import { Request, Response } from "express";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// ── Profile ──────────────────────────────────────────────
export const getProfile = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, phone: true, role: true, createdAt: true },
    });
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json(user);
  } catch {
    res.status(500).json({ error: "Failed to fetch profile" });
  }
};

export const updateProfile = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    const { name, phone } = req.body;
    const user = await prisma.user.update({
      where: { id: userId },
      data: { ...(name ? { name } : {}), ...(phone !== undefined ? { phone } : {}) },
      select: { id: true, name: true, email: true, phone: true, role: true },
    });
    res.json(user);
  } catch {
    res.status(500).json({ error: "Failed to update profile" });
  }
};

// ── Wishlist ─────────────────────────────────────────────
export const getWishlist = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    const items = await prisma.wishlist.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { createdAt: "desc" },
    });
    res.json(items.map((w) => w.event));
  } catch {
    res.status(500).json({ error: "Failed to fetch wishlist" });
  }
};

export const addToWishlist = async (req: Request, res: Response) => {
  try {
    const userId  = (req as any).user.userId;
    const eventId = String(req.params.eventId);
    const item = await prisma.wishlist.create({ data: { userId, eventId } });
    res.json(item);
  } catch (e: any) {
    if (e.code === "P2002") return res.status(400).json({ error: "Already in wishlist" });
    res.status(500).json({ error: "Failed to add to wishlist" });
  }
};

export const removeFromWishlist = async (req: Request, res: Response) => {
  try {
    const userId  = (req as any).user.userId;
    const eventId = String(req.params.eventId);
    await prisma.wishlist.deleteMany({ where: { userId, eventId } });
    res.json({ message: "Removed from wishlist" });
  } catch {
    res.status(500).json({ error: "Failed to remove from wishlist" });
  }
};
