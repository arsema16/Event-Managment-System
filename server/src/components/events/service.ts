import { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../../shared/prisma";
import { AuthUser, currentUser, isAdmin } from "../../shared/http";

/** Event filter: organizers see their own events, admins see all. */
export const eventScope = (user: AuthUser) => (user.role === "admin" ? {} : { organizerId: user.userId });

export const findEvent = (id: string) => prisma.event.findUnique({ where: { id } });
export const findEvents = (args: Prisma.EventFindManyArgs): Promise<any[]> => prisma.event.findMany(args);
export const countEvents = (where?: Prisma.EventWhereInput) => prisma.event.count({ where });
export const findTier = (id: string) => prisma.ticketTier.findUnique({ where: { id } });
export const listActiveTiers = (eventId: string) =>
  prisma.ticketTier.findMany({ where: { eventId, active: true }, orderBy: { price: "asc" } });
export const findPromoByCode = (code: string) =>
  prisma.discountCode.findUnique({ where: { code: code.trim().toUpperCase() } });

// Deleting an event with orders must cancel it instead. Ticketing knows the orders and events cannot
// import ticketing (ticketing already imports events), so app.ts plugs the counter in here.
type OrderCounter = (eventId: string) => Promise<number>;
let countOrders: OrderCounter = async () => { throw new Error("Order counter is not configured"); };
export const setOrderCounter = (counter: OrderCounter) => { countOrders = counter; };
export const countOrdersForEvent = (eventId: string) => countOrders(eventId);

/** Loads an event and checks the caller may manage it. Sends the error response and returns null if not. */
export async function loadOwnedEvent(req: Request, res: Response, id: string, include?: Prisma.EventInclude) {
  const event: any = await prisma.event.findUnique({ where: { id }, ...(include ? { include } : {}) });
  if (!event) { res.status(404).json({ error: "Event not found" }); return null; }
  if (!isAdmin(req) && event.organizerId !== currentUser(req).userId) {
    res.status(403).json({ error: "This event belongs to another organizer" });
    return null;
  }
  return event;
}

/** Keeps Event.price (lowest active tier) and Event.capacity (at least the sum of tier capacities) in sync. */
export async function syncEventAggregates(eventId: string) {
  const ev: any = await prisma.event.findUnique({ where: { id: eventId }, include: { tiers: true } });
  if (!ev) return;
  const tiers: any[] = ev.tiers || [];
  if (!tiers.length) return;
  const active = tiers.filter((t) => t.active);
  const pool = active.length ? active : tiers;
  const price = Math.min(...pool.map((t) => t.price));
  const capSum = tiers.reduce((s, t) => s + t.capacity, 0);
  await prisma.event.update({ where: { id: eventId }, data: { price, capacity: Math.max(ev.capacity || 0, capSum) } });
}

/** Returns an error message for an invalid tier, or null. `sold` stops capacity dropping below tickets already sold. */
export function validateTier(t: any, sold = 0): string | null {
  if (!t || typeof t.name !== "string" || !t.name.trim()) return "Tier name is required";
  if (t.price === "" || t.price === null || t.price === undefined || !(Number(t.price) >= 0)) return "Tier price must be 0 or more";
  const cap = Number(t.capacity);
  if (!Number.isInteger(cap) || cap < 1) return "Tier capacity must be a whole number of at least 1";
  if (cap < sold) return `Capacity cannot be lower than the ${sold} tickets already sold`;
  return null;
}

/** What an event needs before it may leave "draft". */
export function publishErrors(e: { title?: string; date?: any; location?: string }, tiers: any[]): string[] {
  const errs: string[] = [];
  if (!e.title?.trim()) errs.push("Title is required");
  if (!e.location?.trim()) errs.push("Venue is required");
  if (!e.date || isNaN(new Date(e.date).getTime())) errs.push("A valid start date is required");
  if (!tiers.some((t) => t.active !== false)) errs.push("At least one active ticket tier is required");
  return errs;
}
