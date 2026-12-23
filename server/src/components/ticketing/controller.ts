import { Request, Response } from "express";
import { prisma } from "../../shared/prisma";
import { currentUser } from "../../shared/http";
import { getSettings } from "../../shared/settings";
import { findEvent, findTier, findPromoByCode } from "../events";
import { createOrder, OrderError } from "./orders";
import { computeQuote, promoError } from "./pricing";

// POST /events/:id/register
// body: { tierId, quantity, attendeeName, attendeeEmail, promoCode?, gateway? } (gateway is only a label)
// Reserves the seats, creates a pending registration and transaction, and returns the Chapa checkout URL.
// Free orders are confirmed immediately. The payment itself finishes on Chapa's page, see /api/payments.
export const placeOrder = async (req: Request, res: Response) => {
  try {
    const { tierId, gateway, attendeeName, attendeeEmail, promoCode } = req.body || {};
    const result = await createOrder({
      userId: currentUser(req).userId, eventId: String(req.params.id), tierId, quantity: Number(req.body?.quantity ?? 1),
      attendeeName, attendeeEmail, promoCode, gateway,
    });
    res.json({ registration: result.registration, transaction: result.transaction, quote: result.quote, checkoutUrl: result.checkoutUrl, free: result.free });
  } catch (error: any) {
    if (error instanceof OrderError) return res.status(error.status).json({ error: error.message });
    console.error("placeOrder failed:", error);
    res.status(500).json({ error: "Failed to complete your order" });
  }
};

/** A ticket by its code, with the event, tier and latest payment. */
export const getTicket = (ticketCode: string) =>
  prisma.registration.findUnique({
    where: { ticketCode },
    include: {
      event: { include: { organizer: { select: { id: true, name: true, orgName: true } } } },
      tier: true,
      user: { select: { id: true, name: true, email: true } },
      transactions: { select: { reference: true, status: true }, orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

export const showTicket = async (req: Request, res: Response) => {
  try {
    const { userId, role } = currentUser(req);
    const registration = await getTicket(String(req.params.ticketCode));
    if (!registration) return res.status(404).json({ error: "Ticket not found" });
    const isOwner = registration.userId === userId;
    const isStaff = role === "admin" || (role === "organizer" && registration.event.organizerId === userId);
    if (!isOwner && !isStaff) return res.status(403).json({ error: "Forbidden" });
    res.json(registration);
  } catch {
    res.status(500).json({ error: "Failed to fetch ticket" });
  }
};

export const listMyRegistrations = async (req: Request, res: Response) => {
  try {
    const registrations = await prisma.registration.findMany({
      where: { userId: currentUser(req).userId, status: { in: ["confirmed", "checked-in", "refunded"] } },
      include: { event: true, tier: true, transactions: true },
      orderBy: { createdAt: "desc" },
    });
    res.json(registrations);
  } catch {
    res.status(500).json({ error: "Failed to fetch registrations" });
  }
};

// Price preview for the checkout page

const quantityFrom = (req: Request) => Math.max(1, Number(req.query.quantity || 1));

/** GET /public/quote?tierId&quantity: fee preview using the platform fee setting. */
export const previewQuote = async (req: Request, res: Response) => {
  try {
    const { tierId } = req.query as Record<string, string | undefined>;
    const tier = tierId ? await findTier(tierId) : null;
    if (!tier) return res.status(404).json({ error: "Ticket not found" });
    const settings = await getSettings();
    const feePercent = Number(settings.platformFeePercent) || 0;
    res.json({ feePercent, ...computeQuote({ price: tier.price, quantity: quantityFrom(req), feePercent }) });
  } catch { res.status(500).json({ error: "Failed to build quote" }); }
};

/** GET /public/promo/validate?code&eventId&tierId&quantity: pricing preview for the promo field. */
export const previewPromo = async (req: Request, res: Response) => {
  try {
    const { code, eventId, tierId } = req.query as Record<string, string | undefined>;
    if (!code || !eventId || !tierId) return res.status(400).json({ error: "code, eventId and tierId are required" });
    const [promo, event, tier, settings] = await Promise.all([
      findPromoByCode(code), findEvent(eventId), findTier(tierId), getSettings(),
    ]);
    if (!event || !tier || tier.eventId !== eventId) return res.status(404).json({ error: "Event or ticket not found" });
    const err = promoError(promo, { eventId, organizerId: event.organizerId, tierName: tier.name });
    if (err) return res.status(400).json({ valid: false, error: err });
    const quote = computeQuote({ price: tier.price, quantity: quantityFrom(req), feePercent: Number(settings.platformFeePercent) || 0, promo });
    res.json({ valid: true, code: promo!.code, ...quote });
  } catch { res.status(500).json({ error: "Failed to validate promo code" }); }
};
