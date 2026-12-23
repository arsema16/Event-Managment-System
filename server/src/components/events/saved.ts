import { Request, Response } from "express";
import { prisma } from "../../shared/prisma";
import { currentUser, fail } from "../../shared/http";

const uid = (req: Request) => currentUser(req).userId;

/** The compact event shape used on attendee pages. */
export const eventCard = (e: any) => ({
  id: e.id, title: e.title, date: e.date, endDate: e.endDate ?? null, location: e.location, city: e.city,
  imageUrl: e.imageUrl ?? null, price: e.price, doorsOpen: e.doorsOpen ?? null, category: e.category,
});

/** Saved events with their tiers, for the "selling fast" count on the attendee dashboard. */
export const listSavedWithTiers = (userId: string) =>
  prisma.wishlist.findMany({ where: { userId }, include: { event: { include: { tiers: true } } } });

// Wishlist API used by /api/wishlist and /api/user/wishlist

export const getWishlist = async (req: Request, res: Response) => {
  try {
    const items = await prisma.wishlist.findMany({
      where: { userId: uid(req) },
      include: { event: true },
      orderBy: { createdAt: "desc" },
    });
    res.json(items.map((i) => i.event));
  } catch {
    res.status(500).json({ error: "Failed to fetch wishlist" });
  }
};

export const addToWishlist = async (req: Request, res: Response) => {
  try {
    const userId = uid(req);
    const eventId = String(req.params.eventId);
    const existing = await prisma.wishlist.findUnique({ where: { userId_eventId: { userId, eventId } } });
    if (existing) return res.status(400).json({ error: "Already in wishlist" });
    const item = await prisma.wishlist.create({ data: { userId, eventId } });
    res.json(item);
  } catch (e: any) {
    if (e.code === "P2002") return res.status(400).json({ error: "Already in wishlist" });
    res.status(500).json({ error: "Failed to add to wishlist" });
  }
};

export const removeFromWishlist = async (req: Request, res: Response) => {
  try {
    await prisma.wishlist.deleteMany({ where: { userId: uid(req), eventId: String(req.params.eventId) } });
    res.json({ message: "Removed from wishlist" });
  } catch {
    res.status(500).json({ error: "Failed to remove from wishlist" });
  }
};

// Attendee "Saved" tab

export const getSaved = async (req: Request, res: Response) => {
  try {
    const rows = await prisma.wishlist.findMany({ where: { userId: uid(req) }, include: { event: true }, orderBy: { createdAt: "desc" } });
    res.json({ events: rows.map((w) => eventCard(w.event)) });
  } catch (e) { fail(res, e, "Could not load saved events"); }
};

export const removeSaved = async (req: Request, res: Response) => {
  try {
    await prisma.wishlist.deleteMany({ where: { userId: uid(req), eventId: String(req.params.eventId) } });
    res.json({ message: "Removed" });
  } catch (e) { fail(res, e, "Could not remove event"); }
};

// Organizers the attendee follows, with their next approved events.
export const getFollowing = async (req: Request, res: Response) => {
  try {
    const rows = await prisma.follow.findMany({
      where: { followerId: uid(req) }, orderBy: { createdAt: "desc" },
      include: { organizer: { select: { id: true, name: true, orgName: true, orgCity: true, city: true, orgBio: true, avatarUrl: true, kycStatus: true } } },
    });
    const now = new Date();
    const organizers = await Promise.all(rows.map(async (f) => {
      const o = f.organizer;
      const upcoming = await prisma.event.findMany({ where: { organizerId: o.id, status: "approved", date: { gte: now } }, orderBy: { date: "asc" }, take: 3 });
      return { id: o.id, name: o.orgName || o.name, city: o.orgCity || o.city, bio: o.orgBio, avatarUrl: o.avatarUrl, verified: o.kycStatus === "verified", followedAt: f.createdAt, upcoming: upcoming.map(eventCard) };
    }));
    res.json({ organizers });
  } catch (e) { fail(res, e, "Could not load followed organizers"); }
};

export const unfollowOrganizer = async (req: Request, res: Response) => {
  try {
    await prisma.follow.deleteMany({ where: { followerId: uid(req), organizerId: String(req.params.organizerId) } });
    res.json({ message: "Unfollowed" });
  } catch (e) { fail(res, e, "Could not unfollow organizer"); }
};
