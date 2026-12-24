import { Request, Response } from "express";
import { ATTENDEE_ROLES, fail, percentOf, toNumber, trimmed } from "../../shared/http";
import { getSettings } from "../../shared/settings";
import { countUsers } from "../auth";
import { adminEventRow, countEvents, findEvents, hostName, ORGANIZER_INCLUDE } from "../events";
import {
  PAID_STATUSES, aggregateRegistrations, aggregateTransactions, countRegistrations, findPaidRegistrations,
  findTransactions,
} from "../ticketing";

const num = (v: unknown) => toNumber(v);
const DAY_MS = 86400000;
const growth = (current: number, previous: number) => (previous > 0 ? Math.round(((current - previous) / previous) * 1000) / 10 : null);

/** Settled sales and platform fees per organizer, added up from their events. */
export async function organizerTotals() {
  const events = await findEvents({
    where: { organizerId: { not: null } },
    select: { organizerId: true, transactions: { where: { status: "settled" }, select: { amount: true, fee: true } } },
  });
  const totals: Record<string, { events: number; gmv: number; fees: number }> = {};
  for (const e of events ?? []) {
    const t = (totals[e.organizerId] ??= { events: 0, gmv: 0, fees: 0 });
    t.events += 1;
    for (const tx of e.transactions) { t.gmv += num(tx.amount); t.fees += num(tx.fee); }
  }
  return totals;
}

// Older admin endpoints

export const getStats = async (_req: Request, res: Response) => {
  try {
    const [totalEvents, totalRegistrations, totalUsers, revenue] = await Promise.all([
      countEvents(),
      countRegistrations({ status: { in: PAID_STATUSES } }),
      countUsers({ role: { in: ATTENDEE_ROLES } }),
      aggregateRegistrations({ where: { status: { in: PAID_STATUSES } }, _sum: { totalAmount: true } }),
    ]);
    res.json({ totalEvents, totalRegistrations, totalUsers, totalRevenue: revenue._sum.totalAmount ?? 0 });
  } catch {
    res.status(500).json({ error: "Failed to fetch stats" });
  }
};

export const getEventAttendees = async (req: Request, res: Response) => {
  try {
    const registrations = await findPaidRegistrations({
      where: { eventId: String(req.params.id) },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "desc" },
    });
    res.json(registrations);
  } catch {
    res.status(500).json({ error: "Failed to fetch attendees" });
  }
};

export const getRevenueReport = async (_req: Request, res: Response) => {
  try {
    const paid = { status: { in: PAID_STATUSES } };
    const events = await findEvents({
      include: {
        registrations: { where: paid, select: { totalAmount: true, quantity: true, ticketType: true, status: true } },
        _count: { select: { registrations: { where: paid } } },
      },
      orderBy: { date: "asc" },
    });
    res.json(events.map((e) => {
      const revenue = e.registrations.reduce((s: number, r: any) => s + r.totalAmount, 0);
      const tickets = e.registrations.reduce((s: number, r: any) => s + r.quantity, 0);
      const byType = e.registrations.reduce((acc: Record<string, number>, r: any) => {
        acc[r.ticketType] = (acc[r.ticketType] || 0) + r.quantity;
        return acc;
      }, {});
      return { id: e.id, title: e.title, date: e.date, location: e.location, price: e.price, revenue, tickets, registrations: e._count.registrations, byType };
    }));
  } catch {
    res.status(500).json({ error: "Failed to fetch revenue report" });
  }
};

// Console overview

export const getOverview = async (_req: Request, res: Response) => {
  try {
    const now = Date.now();
    const d30 = new Date(now - 30 * DAY_MS);
    const d60 = new Date(now - 60 * DAY_MS);
    const settled = { status: "settled" };
    const live = { status: { in: PAID_STATUSES } };
    const [gmvAgg, gmvRecent, gmvPrev, verifiedOrganizers, pendingKyc, activeAttendees, pendingApprovals,
      ticketsAgg, checkedIn, confirmedAll, moderationA, moderationB, recent, totalEvents] = await Promise.all([
      aggregateTransactions({ where: settled, _sum: { amount: true, fee: true } }),
      aggregateTransactions({ where: { ...settled, createdAt: { gte: d30 } }, _sum: { amount: true } }),
      aggregateTransactions({ where: { ...settled, createdAt: { gte: d60, lt: d30 } }, _sum: { amount: true } }),
      countUsers({ role: "organizer", kycStatus: "verified" }),
      countUsers({ role: "organizer", kycStatus: { not: "verified" } }),
      countUsers({ role: { in: ATTENDEE_ROLES }, status: "active" }),
      countEvents({ status: "pending" }),
      aggregateRegistrations({ where: live, _sum: { quantity: true } }),
      countRegistrations({ status: "checked-in" }),
      countRegistrations(live),
      findEvents({ where: { status: { in: ["pending", "flagged"] } }, orderBy: { createdAt: "desc" }, take: 3, include: ORGANIZER_INCLUDE }),
      findEvents({ where: { status: "approved" }, orderBy: { createdAt: "desc" }, take: 2, include: ORGANIZER_INCLUDE }),
      findTransactions({ orderBy: { createdAt: "desc" }, take: 5, include: { user: { select: { name: true } }, event: { select: { title: true } } } }),
      countEvents(),
    ]);
    res.json({
      gmv: num(gmvAgg._sum.amount),
      platformFees: num(gmvAgg._sum.fee),
      growthPct: growth(num(gmvRecent._sum.amount), num(gmvPrev._sum.amount)),
      verifiedOrganizers,
      pendingKyc,
      activeAttendees,
      pendingApprovals,
      ticketsSold: num(ticketsAgg._sum.quantity),
      totalEvents,
      checkInRate: percentOf(checkedIn, confirmedAll),
      moderation: [...moderationA, ...moderationB].map(adminEventRow),
      recentTransactions: recent.map((t) => ({
        id: t.id, reference: t.reference, user: t.user?.name ?? "Unknown", event: t.event?.title ?? "", gateway: t.gateway,
        amount: t.amount, status: t.status, createdAt: t.createdAt,
      })),
    });
  } catch (e) { fail(res, e, "Failed to load overview"); }
};

export const listTransactions = async (req: Request, res: Response) => {
  try {
    const gateway = trimmed(req.query.gateway), status = trimmed(req.query.status), q = trimmed(req.query.q);
    const where: any = {};
    if (gateway) where.gateway = gateway;
    if (status) where.status = status;
    if (q) where.OR = [
      { reference: { contains: q, mode: "insensitive" } },
      { user: { is: { name: { contains: q, mode: "insensitive" } } } },
      { event: { is: { title: { contains: q, mode: "insensitive" } } } },
    ];
    const rows = await findTransactions({
      where, orderBy: { createdAt: "desc" }, take: 200,
      include: { user: { select: { name: true, email: true } }, event: { select: { title: true } } },
    });
    res.json(rows.map((t) => ({
      id: t.id, reference: t.reference, user: t.user?.name ?? "Unknown", email: t.user?.email ?? "", event: t.event?.title ?? "",
      gateway: t.gateway, amount: t.amount, fee: t.fee, status: t.status, createdAt: t.createdAt,
    })));
  } catch (e) { fail(res, e, "Failed to load transactions"); }
};

// Revenue report for the console. Filters: from, to and groupBy (day, category or organizer).
export const getReports = async (req: Request, res: Response) => {
  try {
    const from = trimmed(req.query.from), to = trimmed(req.query.to);
    const g = trimmed(req.query.groupBy);
    const groupBy = ["day", "category", "organizer"].includes(g) ? g : "day";
    const range: any = {};
    if (from && !isNaN(Date.parse(from))) range.gte = new Date(from);
    if (to && !isNaN(Date.parse(to))) range.lte = new Date(to);
    const where: any = { status: "settled" };
    if (Object.keys(range).length) where.createdAt = range;
    const d30 = new Date(Date.now() - 30 * DAY_MS), d60 = new Date(Date.now() - 60 * DAY_MS);

    const [txs, settings, checkedIn, confirmed, prevAgg, curAgg] = await Promise.all([
      findTransactions({
        where, orderBy: { createdAt: "asc" },
        select: { id: true, amount: true, fee: true, gateway: true, createdAt: true, event: { select: { id: true, title: true, date: true, location: true, price: true, category: true, organizer: { select: { name: true, orgName: true } } } } },
      }),
      getSettings(),
      countRegistrations({ status: "checked-in" }),
      countRegistrations({ status: { in: PAID_STATUSES } }),
      aggregateTransactions({ where: { status: "settled", createdAt: { gte: d60, lt: d30 } }, _sum: { amount: true } }),
      aggregateTransactions({ where: { status: "settled", createdAt: { gte: d30 } }, _sum: { amount: true } }),
    ]);

    const list = txs ?? [];
    const gmv = list.reduce((s, t) => s + num(t.amount), 0);
    const fees = list.reduce((s, t) => s + num(t.fee), 0);
    const group = (key: (t: any) => string) => {
      const m: Record<string, number> = {};
      for (const t of list) { const k = key(t); m[k] = (m[k] ?? 0) + num(t.amount); }
      return Object.entries(m).map(([label, revenue]) => ({ label, revenue, pct: gmv ? Math.round((revenue / gmv) * 100) : 0 }));
    };
    const byRevenue = (a: { revenue: number }, b: { revenue: number }) => b.revenue - a.revenue;
    const byCategory = group((t) => t.event?.category ?? "Other").sort(byRevenue);
    const byOrganizer = group((t) => hostName(t.event?.organizer)).sort(byRevenue);
    const byDay = group((t) => new Date(t.createdAt).toISOString().slice(0, 10)).sort((a, b) => a.label.localeCompare(b.label));
    const byGateway = group((t) => t.gateway).sort(byRevenue);

    const perEvent: Record<string, any> = {};
    for (const t of list) {
      if (!t.event) continue;
      const r = (perEvent[t.event.id] ??= { title: t.event.title, date: t.event.date, location: t.event.location, price: t.event.price, tickets: 0, revenue: 0, byType: {} });
      r.revenue += num(t.amount);
      r.tickets += 1;
    }
    const events = Object.values(perEvent).sort(byRevenue);

    res.json({
      kpis: {
        gmv, fees, feePercent: num(settings.platformFeePercent),
        growthPct: growth(num(curAgg._sum.amount), num(prevAgg._sum.amount)),
        qrVerification: percentOf(checkedIn, confirmed),
      },
      groupBy,
      series: groupBy === "category" ? byCategory : groupBy === "organizer" ? byOrganizer : byDay,
      byCategory, byOrganizer, byDay, byGateway,
      topEvents: events.slice(0, 10),
      events,
    });
  } catch (e) { fail(res, e, "Failed to build report"); }
};

// Numbers shown on the public landing page.
export const platformStats = async (_req: Request, res: Response) => {
  try {
    const [tickets, revenue, organizers, attendees] = await Promise.all([
      aggregateRegistrations({ _sum: { quantity: true }, where: { status: { in: PAID_STATUSES } } }),
      aggregateTransactions({ _sum: { amount: true }, where: { status: "settled" } }),
      countUsers({ role: "organizer", kycStatus: "verified" }),
      countUsers({ role: "attendee" }),
    ]);
    res.json({ ticketsSold: tickets._sum.quantity || 0, grossRevenue: revenue._sum.amount || 0, verifiedOrganizers: organizers, attendees });
  } catch { res.status(500).json({ error: "Failed to fetch stats" }); }
};
