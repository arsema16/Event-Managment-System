import { Request, Response } from "express";
import { prisma } from "../../shared/prisma";
import { currentUser } from "../../shared/http";
import { optionalUser } from "../auth";

export const CATEGORY_INFO: Record<string, string> = {
  "Music & Concerts": "Live Ethio-jazz, electronic nights, and acoustic sessions.",
  "Technology & Innovation": "Developer summits, AI demos, and startup hackathons.",
  "Business & Networking": "Founder salons, investor mixers, and leadership forums.",
  "Art & Culture": "Gallery openings, contemporary sculpture, and film.",
  "Education & Workshops": "Hands-on design labs, masterclasses, and bootcamps.",
  "Sports & Fitness": "City runs, sunrise yoga, and weekend tournaments.",
  "Food & Lifestyle": "Chef tasting tables, coffee cuppings, and food markets.",
  "Entertainment": "Stand-up comedy, theater premieres, and festivals.",
};

const organizerSelect = { id: true, name: true, orgName: true, kycStatus: true, avatarUrl: true };
export const eventInclude = { organizer: { select: organizerSelect }, tiers: true } as const;

// The catalogue only lists approved events that have not happened yet.
const upcoming = () => ({ status: "approved", date: { gte: new Date() } });

/** Shapes an event (with tiers and organizer) for the public catalogue. */
export const shapeEvent = (e: any) => {
  const active = (e.tiers || []).filter((t: any) => t.active);
  const capacity = active.reduce((s: number, t: any) => s + t.capacity, 0);
  const sold = active.reduce((s: number, t: any) => s + t.sold, 0);
  const remaining = Math.max(0, capacity - sold);
  const price = active.length ? Math.min(...active.map((t: any) => t.price)) : e.price;
  const { tiers, organizer, ...rest } = e;
  return {
    ...rest,
    price,
    capacity: capacity || e.capacity,
    remaining,
    soldPercent: capacity ? Math.round((sold / capacity) * 100) : 0,
    organizer: organizer ? { id: organizer.id, name: organizer.name, orgName: organizer.orgName || organizer.name, kycStatus: organizer.kycStatus, avatarUrl: organizer.avatarUrl } : null,
  };
};

export const listEvents = async (req: Request, res: Response) => {
  try {
    const { q, category, city, date, dateFrom, dateTo, maxPrice, minPrice, sort } = req.query as Record<string, string | undefined>;
    const and: any[] = [upcoming()];
    if (q) and.push({ OR: [
      { title: { contains: q, mode: "insensitive" } },
      { location: { contains: q, mode: "insensitive" } },
      { organizer: { is: { OR: [{ orgName: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }] } } },
    ] });
    if (category && category !== "all") and.push({ category });
    if (city && city !== "all") and.push({ city });
    if (date === "custom" && (dateFrom || dateTo)) {
      const from = dateFrom ? new Date(dateFrom) : new Date();
      const to = dateTo ? new Date(dateTo + "T23:59:59") : null;
      and.push({ date: { gte: from, ...(to ? { lte: to } : {}) } });
    } else if (date === "weekend" || date === "month") {
      const now = new Date();
      let start = now, end: Date;
      if (date === "weekend") {
        const dow = now.getDay();
        const toSat = dow === 0 ? -1 : 6 - dow;
        start = new Date(now); start.setDate(now.getDate() + toSat); start.setHours(0, 0, 0, 0);
        if (start < now) start = now;
        end = new Date(now); end.setDate(now.getDate() + toSat + 2); end.setHours(0, 0, 0, 0);
        if (dow === 0) end = new Date(new Date(now).setHours(23, 59, 59, 999));
      } else {
        end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      }
      and.push({ date: { gte: start, lt: end } });
    }
    const events = await prisma.event.findMany({ where: { AND: and }, include: eventInclude, orderBy: { date: "asc" } });
    let out = events.map(shapeEvent);
    if (maxPrice && Number(maxPrice) > 0) out = out.filter((e: any) => e.price <= Number(maxPrice));
    if (minPrice && Number(minPrice) > 0) out = out.filter((e: any) => e.price >= Number(minPrice));
    if (sort === "price-asc") out.sort((a: any, b: any) => a.price - b.price);
    else if (sort === "price-desc") out.sort((a: any, b: any) => b.price - a.price);
    else if (sort === "date") out.sort((a: any, b: any) => +new Date(a.date) - +new Date(b.date));
    else out.sort((a: any, b: any) => b.soldPercent - a.soldPercent || +new Date(a.date) - +new Date(b.date)); // popularity
    res.json(out);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to fetch events" });
  }
};

const DEFAULT_HIGHLIGHTS = [
  { title: "Instant QR Pass", text: "Zero-wait contactless door check-in.", icon: "qr" },
  { title: "Verified Organizer", text: "Every listing is reviewed before tickets go on sale.", icon: "shield" },
  { title: "Secure Payment", text: "Pay in ETB with Telebirr, CBE Birr or card.", icon: "card" },
  { title: "Buyer Guarantee", text: "Instant refund if the event is rescheduled or canceled.", icon: "clock" },
];

export const getEvent = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const caller = optionalUser(req);
    const event = await prisma.event.findUnique({ where: { id }, include: eventInclude });
    const canSee = event && (event.status === "approved" || caller?.role === "admin" || (caller && caller.userId === event.organizerId));
    if (!event || !canSee) return res.status(404).json({ error: "Event not found" });

    const shaped: any = shapeEvent(event);
    shaped.tiers = event.tiers
      .filter((t) => t.active)
      .sort((a, b) => a.price - b.price)
      .map((t) => ({ id: t.id, name: t.name, description: t.description, price: t.price, capacity: t.capacity, sold: t.sold, remaining: Math.max(0, t.capacity - t.sold) }));
    shaped.highlights = Array.isArray(event.highlights) && (event.highlights as any[]).length ? event.highlights : DEFAULT_HIGHLIGHTS;
    shaped.label = shaped.soldPercent >= 70 ? "Selling Fast" : null;
    if (event.organizerId) {
      const [eventsHosted, followerCount, follow] = await Promise.all([
        prisma.event.count({ where: { organizerId: event.organizerId, status: "approved" } }),
        prisma.follow.count({ where: { organizerId: event.organizerId } }),
        caller ? prisma.follow.findUnique({ where: { followerId_organizerId: { followerId: caller.userId, organizerId: event.organizerId } } }) : Promise.resolve(null),
      ]);
      shaped.organizer = { ...shaped.organizer, eventsHosted, followerCount, isFollowing: !!follow };
    }
    if (caller) {
      const w = await prisma.wishlist.findUnique({ where: { userId_eventId: { userId: caller.userId, eventId: id } } });
      shaped.isWishlisted = !!w;
    }
    res.json(shaped);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to fetch event" });
  }
};

export const featured = async (_req: Request, res: Response) => {
  try {
    const events = await prisma.event.findMany({ where: upcoming(), include: eventInclude, orderBy: { date: "asc" } });
    const shaped = events.map(shapeEvent);
    // Verified organizers first, then the soonest.
    shaped.sort((a: any, b: any) => Number(b.organizer?.kycStatus === "verified") - Number(a.organizer?.kycStatus === "verified") || +new Date(a.date) - +new Date(b.date));
    res.json(shaped.slice(0, 4));
  } catch { res.status(500).json({ error: "Failed to fetch featured events" }); }
};

export const trendingLabel = (pct: number, category?: string) =>
  pct >= 85 ? `${pct}% Claimed` : pct >= 50 ? "Selling Fast" : category === "Sports & Fitness" ? "Community" : "Upcoming";

export const trending = async (_req: Request, res: Response) => {
  try {
    const events = await prisma.event.findMany({ where: upcoming(), include: eventInclude });
    const shaped = events.map(shapeEvent).sort((a: any, b: any) => b.soldPercent - a.soldPercent).slice(0, 3);
    res.json(shaped.map((e: any) => ({ ...e, label: trendingLabel(e.soldPercent, e.category) })));
  } catch { res.status(500).json({ error: "Failed to fetch trending events" }); }
};

export const categories = async (_req: Request, res: Response) => {
  try {
    const rows = await prisma.event.findMany({ where: upcoming(), select: { category: true } });
    const counts: Record<string, number> = {};
    rows.forEach((r) => { counts[r.category] = (counts[r.category] || 0) + 1; });
    res.json(Object.entries(CATEGORY_INFO).map(([name, description]) => ({ name, description, count: counts[name] || 0 })));
  } catch { res.status(500).json({ error: "Failed to fetch categories" }); }
};

export const cities = async (_req: Request, res: Response) => {
  try {
    const rows = await prisma.event.findMany({ where: upcoming(), select: { city: true }, distinct: ["city"], orderBy: { city: "asc" } });
    res.json(rows.map((r) => r.city));
  } catch { res.status(500).json({ error: "Failed to fetch cities" }); }
};

export const organizerProfile = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const caller = optionalUser(req);
    const org = await prisma.user.findUnique({ where: { id } });
    if (!org || org.role !== "organizer") return res.status(404).json({ error: "Organizer not found" });
    const [events, followerCount, follow] = await Promise.all([
      prisma.event.findMany({ where: { organizerId: id, status: "approved" }, include: eventInclude, orderBy: { date: "asc" } }),
      prisma.follow.count({ where: { organizerId: id } }),
      caller ? prisma.follow.findUnique({ where: { followerId_organizerId: { followerId: caller.userId, organizerId: id } } }) : Promise.resolve(null),
    ]);
    const now = Date.now();
    const shaped = events.map(shapeEvent);
    res.json({
      id: org.id, name: org.orgName || org.name, bio: org.orgBio, city: org.orgCity || org.city, email: org.email,
      avatarUrl: org.avatarUrl, kycStatus: org.kycStatus, eventsHosted: events.length, followerCount, isFollowing: !!follow,
      upcoming: shaped.filter((e: any) => +new Date(e.date) >= now),
      past: shaped.filter((e: any) => +new Date(e.date) < now).reverse(),
    });
  } catch { res.status(500).json({ error: "Failed to fetch organizer" }); }
};

export const toggleFollow = async (req: Request, res: Response) => {
  try {
    const followerId = currentUser(req).userId;
    const organizerId = String(req.params.id);
    if (followerId === organizerId) return res.status(400).json({ error: "You can't follow yourself" });
    const org = await prisma.user.findUnique({ where: { id: organizerId }, select: { role: true } });
    if (!org || org.role !== "organizer") return res.status(404).json({ error: "Organizer not found" });
    const existing = await prisma.follow.findUnique({ where: { followerId_organizerId: { followerId, organizerId } } });
    if (existing) await prisma.follow.delete({ where: { id: existing.id } });
    else await prisma.follow.create({ data: { followerId, organizerId } });
    const followerCount = await prisma.follow.count({ where: { organizerId } });
    res.json({ following: !existing, followerCount });
  } catch { res.status(500).json({ error: "Failed to update follow" }); }
};
