import { Request, Response } from "express";
import { prisma } from "../../shared/prisma";
import { currentUser, fail } from "../../shared/http";
import { getUserById } from "../auth";
import { eventCard, listSavedWithTiers } from "../events";
import { getPendingCheckoutUrl, PENDING_TTL_MS } from "../payments";

const uid = (req: Request) => currentUser(req).userId;

/** Numeric booking ref like MELA-89241, taken from the transaction reference (or derived from the registration id). */
export const bookingRef = (reg: any): string => {
  const ref: string | undefined = reg.transactions?.[0]?.reference;
  const digits = (ref || "").replace(/\D/g, "");
  if (digits.length >= 5) return `MELA-${digits.slice(-5)}`;
  let h = 0;
  for (const c of String(reg.id)) h = (h * 31 + c.charCodeAt(0)) % 100000;
  return `MELA-${String(h).padStart(5, "0")}`;
};

const isRefunded = (status: string) => status === "refunded" || status === "cancelled";

// A ticket is active while it is paid for and the event has not happened yet.
const isActive = (r: any, now = new Date()) => r.status === "confirmed" && new Date(r.event.date) >= now;

const ticketDto = (r: any, now = new Date()) => ({
  id: r.id, ticketCode: r.ticketCode, quantity: r.quantity, tier: r.tier?.name ?? r.ticketType,
  totalAmount: r.totalAmount, status: r.status, active: isActive(r, now),
  paymentMethod: r.paymentMethod, createdAt: r.createdAt, checkedInAt: r.checkedInAt ?? null,
  bookingRef: bookingRef(r), event: eventCard(r.event),
});

const REG_INCLUDE = { event: true, tier: true, transactions: { orderBy: { createdAt: "desc" as const }, take: 1 } };

// "My Tickets" and the dashboard only show paid tickets. Booking history also lists pending and failed orders.
async function myRegistrations(userId: string, onlyIssued = true) {
  const where: any = onlyIssued ? { userId, status: { in: ["confirmed", "checked-in", "refunded"] } } : { userId };
  return prisma.registration.findMany({ where, include: REG_INCLUDE, orderBy: { createdAt: "desc" } });
}

// "Selling fast" means 70% of the capacity is gone or fewer than 20 seats are left.
const sellingFast = (e: any) => {
  const tiers = e.tiers || [];
  const cap = tiers.reduce((s: number, t: any) => s + (t.capacity || 0), 0) || e.capacity || 0;
  const sold = tiers.reduce((s: number, t: any) => s + (t.sold || 0), 0);
  return cap > 0 && (sold / cap >= 0.7 || cap - sold < 20);
};

export const getDashboard = async (req: Request, res: Response) => {
  try {
    const userId = uid(req);
    const now = new Date();
    const [regs, saved, user] = await Promise.all([myRegistrations(userId), listSavedWithTiers(userId), getUserById(userId)]);
    const valid = regs.filter((r: any) => !isRefunded(r.status));
    const totalTickets = valid.reduce((s: number, r: any) => s + r.quantity, 0);
    const activeRegs = valid.filter((r: any) => isActive(r, now));
    const activePasses = activeRegs.reduce((s: number, r: any) => s + r.quantity, 0);
    const upcomingEvents = new Map<string, Date>();
    for (const r of activeRegs) upcomingEvents.set(r.eventId, new Date(r.event.date));
    const nextDate = [...upcomingEvents.values()].sort((a, b) => +a - +b)[0] ?? null;
    res.json({
      name: user?.name ?? "",
      stats: {
        totalTickets,
        activePasses,
        allActive: totalTickets > 0 && activePasses === totalTickets,
        upcomingCount: upcomingEvents.size,
        nextEventDate: nextDate,
        savedCount: saved.length,
        sellingFastCount: saved.filter((w: any) => sellingFast(w.event)).length,
      },
      recent: regs.slice(0, 2).map((r: any) => ticketDto(r, now)),
    });
  } catch (e) { fail(res, e, "Could not load dashboard"); }
};

export const getTickets = async (req: Request, res: Response) => {
  try {
    const now = new Date();
    const tickets = (await myRegistrations(uid(req))).map((r: any) => ticketDto(r, now));
    res.json({
      tickets,
      counts: {
        orders: tickets.length,
        passes: tickets.reduce((s: number, t: any) => s + t.quantity, 0),
        all: tickets.length,
        active: tickets.filter((t: any) => t.active).length,
        past: tickets.filter((t: any) => !t.active).length,
      },
    });
  } catch (e) { fail(res, e, "Could not load tickets"); }
};

/** One entry per event the user holds an active ticket for, soonest first. */
export const getUpcoming = async (req: Request, res: Response) => {
  try {
    const now = new Date();
    const regs = (await myRegistrations(uid(req))).filter((r: any) => isActive(r, now));
    const byEvent = new Map<string, any>();
    for (const r of regs) {
      const cur = byEvent.get(r.eventId);
      if (!cur) byEvent.set(r.eventId, { event: eventCard(r.event), ticketCode: r.ticketCode, quantity: r.quantity });
      else cur.quantity += r.quantity;
    }
    const events = [...byEvent.values()].sort((a, b) => +new Date(a.event.date) - +new Date(b.event.date));
    res.json({ events });
  } catch (e) { fail(res, e, "Could not load upcoming events"); }
};

const paymentStatus = (r: any) => {
  const txn = r.transactions?.[0]?.status;
  if (r.status === "refunded" || txn === "refunded") return "refunded";
  if (r.status === "cancelled") return "cancelled";
  if (txn === "failed") return "failed";
  if (txn === "pending") return "pending";
  return "paid";
};

export const getHistory = async (req: Request, res: Response) => {
  try {
    const q = String(req.query.q || "").trim().toLowerCase();
    const status = String(req.query.status || "all");
    const regs = await myRegistrations(uid(req), false);
    // Unpaid orders that are still inside their time window get their checkout link back so the buyer can resume.
    const checkoutUrls = new Map<string, string>();
    for (const r of regs as any[]) {
      const t = r.transactions?.[0];
      if (r.status === "pending" && t?.status === "pending" && Date.now() - new Date(t.createdAt).getTime() < PENDING_TTL_MS) {
        const url = await getPendingCheckoutUrl(t.reference).catch(() => null);
        if (url) checkoutUrls.set(r.id, url);
      }
    }
    let rows = regs.map((r: any) => ({
      checkoutUrl: checkoutUrls.get(r.id) ?? null,
      id: r.id, bookingRef: bookingRef(r), ticketCode: r.ticketCode, eventId: r.eventId,
      eventTitle: r.event.title, eventDate: r.event.date, createdAt: r.createdAt,
      quantity: r.quantity, tier: r.tier?.name ?? r.ticketType, amount: r.totalAmount, fee: r.feeAmount,
      status: paymentStatus(r), reference: r.transactions?.[0]?.reference ?? null,
      gateway: r.transactions?.[0]?.gateway ?? r.paymentMethod, orderStatus: r.status,
    }));
    if (status !== "all") rows = rows.filter((r) => r.status === status);
    if (q) rows = rows.filter((r) => r.bookingRef.toLowerCase().includes(q) || r.eventTitle.toLowerCase().includes(q) || (r.reference || "").toLowerCase().includes(q));
    res.json({ bookings: rows });
  } catch (e) { fail(res, e, "Could not load booking history"); }
};
