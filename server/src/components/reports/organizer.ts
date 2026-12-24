import { Request, Response } from "express";
import { currentUser, handle, sumAmount, sumQuantity, toNumber } from "../../shared/http";
import { getSettings } from "../../shared/settings";
import { getUserById, listAdminIds } from "../auth";
import { eventScope, findEvents, loadOwnedEvent } from "../events";
import { notifyMany } from "../notifications";
import { findPaidRegistrations } from "../ticketing";

const report = (fn: (req: Request, res: Response) => Promise<unknown>) => handle("reports", fn);

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_MS = 864e5;
const growth = (current: number, previous: number) => (previous > 0 ? Math.round(((current - previous) / previous) * 1000) / 10 : null);
const ageMs = (d: Date | string) => Date.now() - new Date(d).getTime();

export const dashboard = report(async (req, res) => {
  const events = await findEvents({ where: eventScope(currentUser(req)), include: { tiers: true }, orderBy: { date: "asc" } });
  const ids = events.map((e) => e.id);
  const regs = ids.length
    ? await findPaidRegistrations({ where: { eventId: { in: ids } }, include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" } })
    : [];
  const now = new Date();
  const ticketsSold = sumQuantity(regs);
  const checkedIn = sumQuantity(regs.filter((r) => r.status === "checked-in"));

  const last7: { day: string; date: string; revenue: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
    const next = new Date(d); next.setDate(d.getDate() + 1);
    last7.push({ day: DAYS[d.getDay()], date: d.toISOString().slice(0, 10), revenue: sumAmount(regs.filter((r) => new Date(r.createdAt) >= d && new Date(r.createdAt) < next)) });
  }
  const month = 30 * DAY_MS;
  const thisMonth = sumQuantity(regs.filter((r) => ageMs(r.createdAt) < month));
  const lastMonth = sumQuantity(regs.filter((r) => ageMs(r.createdAt) >= month && ageMs(r.createdAt) < 2 * month));

  res.json({
    totalEvents: events.length,
    activeEvents: events.filter((e) => e.status === "approved" && new Date(e.endDate || e.date) >= now).length,
    ticketsSold,
    ticketsGrowthPct: growth(thisMonth, lastMonth),
    totalRevenue: sumAmount(regs),
    attendanceRate: ticketsSold ? Math.round((checkedIn / ticketsSold) * 1000) / 10 : 0,
    last7, last7Total: last7.reduce((s, d) => s + d.revenue, 0),
    recent: regs.slice(0, 5).map((r) => ({ id: r.id, name: r.attendeeName || r.user?.name || "Guest", quantity: r.quantity, ticketType: r.ticketType, amount: r.totalAmount, createdAt: r.createdAt })),
    performance: events.slice(0, 8).map((e) => {
      const er = regs.filter((r) => r.eventId === e.id);
      return { id: e.id, title: e.title, date: e.date, sold: sumQuantity(er), capacity: e.capacity, revenue: sumAmount(er), status: e.status };
    }),
  });
});

// The organizer's event list with tickets sold and revenue per event.
export const eventSummaries = report(async (req, res) => {
  const events = await findEvents({ where: eventScope(currentUser(req)), include: { tiers: true }, orderBy: { date: "desc" } });
  const ids = events.map((e) => e.id);
  const regs = ids.length ? await findPaidRegistrations({ where: { eventId: { in: ids } }, select: { eventId: true, quantity: true, totalAmount: true } }) : [];
  const items = events.map((e) => {
    const er = regs.filter((r) => r.eventId === e.id);
    return { id: e.id, title: e.title, date: e.date, location: e.location, city: e.city, imageUrl: e.imageUrl, status: e.status, adminNote: (e as any).adminNote ?? null, capacity: e.capacity, gate: e.gate, price: e.price, tiersCount: e.tiers.length, sold: sumQuantity(er), revenue: sumAmount(er) };
  });
  const counts: Record<string, number> = { all: items.length };
  items.forEach((i) => { counts[i.status] = (counts[i.status] || 0) + 1; });
  const live = items.filter((i) => i.status === "approved");
  res.json({ events: items, counts, activeSold: live.reduce((s, i) => s + i.sold, 0), activeCapacity: live.reduce((s, i) => s + i.capacity, 0) });
});

// Attendance report for one event, with search and filters.
export const attendance = report(async (req, res) => {
  const { eventId, q, tier, status } = req.query as Record<string, string | undefined>;
  if (!eventId) return res.status(400).json({ error: "eventId is required" });
  const event = await loadOwnedEvent(req, res, eventId);
  if (!event) return;
  const all = await findPaidRegistrations({ where: { eventId }, include: { user: { select: { name: true, email: true } } }, orderBy: { createdAt: "desc" } });
  const term = (q || "").trim().toLowerCase();
  const rows = all.filter((r) => {
    if (tier && r.ticketType !== tier) return false;
    if (status === "checked-in" && r.status !== "checked-in") return false;
    if (status === "pending" && r.status !== "confirmed") return false;
    if (!term) return true;
    return [r.attendeeName, r.user?.name, r.attendeeEmail, r.user?.email, r.ticketCode].some((v) => (v || "").toLowerCase().includes(term));
  }).map((r) => ({
    id: r.id, ticketCode: r.ticketCode, name: r.attendeeName || r.user?.name || "Guest", email: r.attendeeEmail || r.user?.email || "",
    ticketType: r.ticketType, quantity: r.quantity, paid: r.totalAmount, status: r.status, checkedInAt: r.checkedInAt,
  }));
  const total = sumQuantity(all), checked = sumQuantity(all.filter((r) => r.status === "checked-in"));
  res.json({
    event: { id: event.id, title: event.title, gate: event.gate, capacity: event.capacity },
    stats: { total, checkedIn: checked, pending: total - checked, arrivalRate: total ? Math.round((checked / total) * 1000) / 10 : 0 },
    tiers: [...new Set(all.map((r) => r.ticketType))],
    attendees: rows,
  });
});

// Sales and revenue report: gross, platform fees and net, by event, ticket tier and day, with an optional date range.
export const sales = report(async (req, res) => {
  const { from, to, eventId } = req.query as Record<string, string | undefined>;
  const user = currentUser(req);
  const settings = await getSettings();
  const pct = toNumber(settings.platformFeePercent, 5);
  const events = await findEvents({ where: { ...eventScope(user), ...(eventId ? { id: eventId } : {}) }, select: { id: true, title: true } });
  const ids = events.map((e) => e.id);
  const where: any = { eventId: { in: ids } };
  if (from || to) where.createdAt = { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(`${to}T23:59:59.999Z`) } : {}) };
  const regs = ids.length ? await findPaidRegistrations({ where, include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" } }) : [];
  const fee = (n: number) => Math.round(n * pct) / 100;
  const gross = sumAmount(regs);
  const titleOf = (id: string) => events.find((e) => e.id === id)?.title || "Event";

  const byEvent = events.map((e) => {
    const r = regs.filter((x) => x.eventId === e.id);
    const g = sumAmount(r);
    return { eventId: e.id, title: e.title, tickets: sumQuantity(r), gross: g, fee: fee(g), net: g - fee(g) };
  });
  const dayMap: Record<string, number> = {};
  const tierMap: Record<string, { tickets: number; gross: number }> = {};
  regs.forEach((r) => {
    const d = new Date(r.createdAt).toISOString().slice(0, 10);
    dayMap[d] = (dayMap[d] || 0) + r.totalAmount;
    const t = (tierMap[r.ticketType] ||= { tickets: 0, gross: 0 });
    t.tickets += r.quantity;
    t.gross += r.totalAmount;
  });

  // Growth compares the last 30 days with the 30 before, ignoring the date filter.
  const month = 30 * DAY_MS;
  const allRegs = ids.length ? await findPaidRegistrations({ where: { eventId: { in: ids } }, select: { totalAmount: true, createdAt: true } }) : [];
  const current = sumAmount(allRegs.filter((r) => ageMs(r.createdAt) < month));
  const previous = sumAmount(allRegs.filter((r) => ageMs(r.createdAt) >= month && ageMs(r.createdAt) < 2 * month));
  const me = await getUserById(user.userId);

  res.json({
    feePercent: pct, gross, fees: fee(gross), net: gross - fee(gross), tickets: sumQuantity(regs),
    growthPct: growth(current, previous),
    byEvent, byTier: Object.entries(tierMap).map(([tier, v]) => ({ tier, ...v })),
    byDay: Object.entries(dayMap).sort(([a], [b]) => a.localeCompare(b)).map(([date, revenue]) => ({ date, revenue })),
    orders: regs.slice(0, 50).map((r) => ({
      id: r.id, orderId: `#ORD-${String(r.id).replace(/-/g, "").slice(0, 4).toUpperCase()}`, buyer: r.attendeeName || r.user?.name || "Guest",
      event: titleOf(r.eventId), ticketType: r.ticketType, quantity: r.quantity, method: r.paymentMethod,
      net: r.totalAmount - fee(r.totalAmount), gross: r.totalAmount, status: "settled", createdAt: r.createdAt,
    })),
    payout: { method: me?.payoutMethod || null, phone: me?.phone || null, kycStatus: me?.kycStatus || "none" },
  });
});

export const requestPayout = report(async (req, res) => {
  const user = await getUserById(currentUser(req).userId);
  if (!user?.payoutMethod) return res.status(400).json({ error: "Set a payout method in Settings first" });
  if (user.kycStatus !== "verified") return res.status(400).json({ error: "KYC verification is required before payouts" });
  const amount = toNumber(req.body?.amount);
  const adminIds = await listAdminIds();
  const msg = `${user.orgName || user.name} requested an instant payout${amount ? ` of ${Math.round(amount).toLocaleString("en-US")} ETB` : ""} via ${user.payoutMethod}.`;
  await notifyMany([
    { userId: user.id, title: "Payout requested", message: "Your instant payout request was sent for processing.", type: "payment" },
    ...adminIds.map((id) => ({ userId: id, title: "Payout request", message: msg, type: "payment" })),
  ]);
  res.json({ ok: true, message: "Payout request sent. You will be notified once it is processed." });
});
