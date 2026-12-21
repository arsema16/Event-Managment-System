import { Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

export const getWishlist = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    const items = await prisma.wishlist.findMany({
      where: { userId },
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
    const userId  = (req as any).user.userId;
    const eventId = String(req.params.id);
    const existing = await prisma.wishlist.findUnique({ where: { userId_eventId: { userId, eventId } } });
    if (existing) return res.status(400).json({ error: "Already in wishlist" });
    const item = await prisma.wishlist.create({ data: { userId, eventId } });
    res.json(item);
  } catch {
    res.status(500).json({ error: "Failed to add to wishlist" });
  }
};

export const removeFromWishlist = async (req: Request, res: Response) => {
  try {
    const userId  = (req as any).user.userId;
    const eventId = String(req.params.id);
    await prisma.wishlist.deleteMany({ where: { userId, eventId } });
    res.json({ message: "Removed from wishlist" });
  } catch {
    res.status(500).json({ error: "Failed to remove from wishlist" });
  }
};
