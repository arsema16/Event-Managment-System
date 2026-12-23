import { prisma } from "../../shared/prisma";
import { getSettings } from "../../shared/settings";
import { getUserById } from "../auth";
import { findEvent, listActiveTiers, findPromoByCode } from "../events";
import { notifyTicketIssued } from "../notifications";
import {
  startPayment, expireStalePending, isPaymentConfigured, paymentNotConfiguredMessage, GatewayError,
  type OrderCallbacks,
} from "../payments";
import { computeQuote, promoError, generateTicketCode, generateTxnRef } from "./pricing";

export class OrderError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function safeNotify(registrationId: string) {
  try { await notifyTicketIssued(registrationId); } catch (e) { console.error("[ticketing] notifyTicketIssued failed", e); }
}

export interface CreateOrderInput {
  userId: string;
  eventId: string;
  tierId?: string;
  quantity: number;
  attendeeName?: string;
  attendeeEmail?: string;
  promoCode?: string;
  gateway?: string;
}

/**
 * Creates an order: checks the event and tier, prices it, reserves the seats and opens the checkout.
 * Free orders are confirmed straight away. Paid orders stay pending until the payment is verified.
 */
export async function createOrder(input: CreateOrderInput) {
  const { userId, eventId, quantity } = input;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) throw new OrderError(400, "Quantity must be between 1 and 10");

  const event = await findEvent(eventId);
  if (!event || event.status !== "approved") throw new OrderError(404, "Event not found or not on sale");
  if (event.date.getTime() < Date.now()) throw new OrderError(400, "This event has already taken place");

  await expireStalePending().catch(() => undefined);

  const tiers = await listActiveTiers(eventId);
  const tier = input.tierId ? tiers.find((t) => t.id === input.tierId) : tiers[0];
  if (!tier) throw new OrderError(400, "Ticket tier is not available");
  if (tier.capacity - tier.sold < quantity) throw new OrderError(409, "Not enough tickets left in this tier");

  const user = await getUserById(userId);
  const settings = await getSettings();
  const feePercent = Number(settings.platformFeePercent) || 0;

  let promo: any = null;
  if (input.promoCode) {
    promo = await findPromoByCode(String(input.promoCode));
    const err = promoError(promo, { eventId, organizerId: event.organizerId, tierName: tier.name });
    if (err) throw new OrderError(400, err);
  }
  const quote = computeQuote({ price: tier.price, quantity, feePercent, promo });
  const free = quote.total <= 0;
  if (!free && !isPaymentConfigured()) throw new OrderError(503, paymentNotConfiguredMessage());

  const label = String(input.gateway || "").trim() || "Chapa";
  const { registration, transaction } = await prisma.$transaction(async (tx) => {
    // Atomic seat reservation: the update only matches while enough seats are left, so two buyers cannot oversell.
    const reserved = await tx.ticketTier.updateMany({
      where: { id: tier.id, active: true, sold: { lte: tier.capacity - quantity } },
      data: { sold: { increment: quantity } },
    });
    if (reserved.count === 0) throw new OrderError(409, "Sold out - not enough tickets left");
    if (promo) {
      const used = await tx.discountCode.updateMany({ where: { id: promo.id, usedCount: { lt: promo.maxUses } }, data: { usedCount: { increment: 1 } } });
      if (used.count === 0) throw new OrderError(400, "This promo code has reached its usage limit");
    }
    let ticketCode = generateTicketCode();
    for (let i = 0; i < 8 && (await tx.registration.findUnique({ where: { ticketCode } })); i++) ticketCode = generateTicketCode();
    const registration = await tx.registration.create({
      data: {
        userId, eventId, tierId: tier.id, ticketType: tier.name, quantity,
        totalAmount: quote.total, feeAmount: quote.fee, paymentMethod: free ? "Free" : label, status: free ? "confirmed" : "pending", ticketCode,
        attendeeName: input.attendeeName || user?.name || null, attendeeEmail: input.attendeeEmail || user?.email || null,
        promoCode: promo ? promo.code : null,
      },
      include: { event: true, tier: true },
    });
    let reference = generateTxnRef();
    for (let i = 0; i < 8 && (await tx.transaction.findUnique({ where: { reference } })); i++) reference = generateTxnRef();
    const transaction = await tx.transaction.create({
      data: { reference, userId, eventId, registrationId: registration.id, gateway: free ? "Free" : "Chapa", amount: quote.total, fee: quote.fee, status: free ? "settled" : "pending" },
    });
    return { registration, transaction };
  });

  if (free) {
    await safeNotify(registration.id);
    return { registration, transaction, quote, free: true as const, checkoutUrl: null };
  }

  try {
    const fullName = String(registration.attendeeName || user?.name || "Guest Attendee").trim();
    const [firstName, ...rest] = fullName.split(/\s+/);
    const { checkoutUrl } = await startPayment({
      amount: quote.total,
      email: registration.attendeeEmail || user?.email || "",
      firstName, lastName: rest.join(" ") || "Attendee", phone: user?.phone,
      reference: transaction.reference,
      ticketCode: registration.ticketCode,
      description: `${quantity} ${tier.name} ticket${quantity > 1 ? "s" : ""} ${event.title}`,
    });
    return { registration, transaction, quote, free: false as const, checkoutUrl };
  } catch (e: any) {
    await releaseOrder(transaction.reference).catch((err) => console.error("[ticketing] rollback failed", err));
    if (e instanceof GatewayError) throw new OrderError(e.status === 503 ? 503 : 502, e.message);
    throw e;
  }
}

/** Cancels an unpaid order and gives back the seats and promo use. True only for the call that released it. */
export async function releaseOrder(reference: string): Promise<boolean> {
  const txn = await prisma.transaction.findUnique({ where: { reference }, include: { registration: true } });
  if (!txn) return false;
  return prisma.$transaction(async (tx) => {
    const t = await tx.transaction.updateMany({ where: { id: txn.id, status: "pending" }, data: { status: "failed" } });
    if (t.count === 0) return false;
    const reg = txn.registration;
    if (reg) {
      const r = await tx.registration.updateMany({ where: { id: reg.id, status: "pending" }, data: { status: "cancelled" } });
      if (r.count > 0) {
        if (reg.tierId) await tx.ticketTier.updateMany({ where: { id: reg.tierId, sold: { gte: reg.quantity } }, data: { sold: { decrement: reg.quantity } } });
        if (reg.promoCode) await tx.discountCode.updateMany({ where: { code: reg.promoCode, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } });
      }
    }
    return true;
  });
}

/** Marks a pending order paid and sends the tickets. True only for the call that settled it. */
export async function settleOrder(reference: string, method?: string | null): Promise<boolean> {
  const txn = await prisma.transaction.findUnique({ where: { reference }, include: { registration: true } });
  if (!txn || !txn.registrationId) return false;
  const gateway = method || "Other";
  const claimed = await prisma.$transaction(async (tx) => {
    const t = await tx.transaction.updateMany({ where: { id: txn.id, status: "pending" }, data: { status: "settled", gateway } });
    if (t.count === 0) return false;
    await tx.registration.updateMany({ where: { id: txn.registrationId!, status: "pending" }, data: { status: "confirmed", paymentMethod: gateway } });
    return true;
  });
  if (claimed) await safeNotify(txn.registrationId);
  return claimed;
}

/**
 * A payment that succeeded at the gateway after the order had already expired and its seats were released.
 * Tries to take the seats again. If the tier is sold out the order stays failed and must be refunded by hand.
 */
export async function revivePaidOrder(reference: string, method?: string | null): Promise<boolean> {
  const txn = await prisma.transaction.findUnique({ where: { reference }, include: { registration: true } });
  const reg = txn?.registration;
  if (!txn || !reg || reg.status !== "cancelled" || !reg.tierId) return false;
  const tierId = reg.tierId;
  const ok = await prisma.$transaction(async (tx) => {
    const tier = await tx.ticketTier.findUnique({ where: { id: tierId } });
    if (!tier) return false;
    const reserved = await tx.ticketTier.updateMany({ where: { id: tier.id, sold: { lte: tier.capacity - reg.quantity } }, data: { sold: { increment: reg.quantity } } });
    if (reserved.count === 0) return false;
    const t = await tx.transaction.updateMany({ where: { id: txn.id, status: "failed" }, data: { status: "settled", gateway: method || "Other" } });
    if (t.count === 0) {
      await tx.ticketTier.updateMany({ where: { id: tier.id }, data: { sold: { decrement: reg.quantity } } });
      return false;
    }
    await tx.registration.updateMany({ where: { id: reg.id, status: "cancelled" }, data: { status: "confirmed", paymentMethod: method || "Other" } });
    return true;
  });
  if (ok) await safeNotify(reg.id);
  else console.error(`[ticketing] ${txn.reference} was paid after the order expired and the tier is sold out - refund manually`);
  return ok;
}

/** What the payments component calls back into. app.ts registers this with setOrderCallbacks. */
export const orderCallbacks: OrderCallbacks = {
  findPayment: (reference) => prisma.transaction.findUnique({ where: { reference }, include: { registration: true } }),
  findPaymentById: (id) => prisma.transaction.findUnique({ where: { id }, include: { registration: true } }),
  markPaid: settleOrder,
  markFailed: releaseOrder,
  revivePaid: revivePaidOrder,
  listStalePending: async (olderThan, limit) => {
    const rows = await prisma.transaction.findMany({
      where: { status: "pending", amount: { gt: 0 }, createdAt: { lt: olderThan } },
      select: { reference: true }, take: limit,
    });
    return rows.map((r) => r.reference);
  },
};
