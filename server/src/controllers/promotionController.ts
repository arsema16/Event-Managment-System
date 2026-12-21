import { Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
import { sendEmail, eventPromoTemplate, ticketConfirmTemplate } from "../services/emailService";

const prisma = new PrismaClient();

// ── DISCOUNT CODES ──────────────────────────────────────────────────────────

export const createDiscountCode = async (req: Request, res: Response) => {
  try {
    const { code, discount, maxUses, expiresAt } = req.body;
    const existing = await prisma.discountCode.findUnique({ where: { code } });
    if (existing) return res.status(400).json({ error: "Code already exists" });
    const dc = await prisma.discountCode.create({
      data: { code: code.toUpperCase(), discount: Number(discount), maxUses: Number(maxUses) || 100, expiresAt: expiresAt ? new Date(expiresAt) : null },
    });
    res.json(dc);
  } catch { res.status(500).json({ error: "Failed to create discount code" }); }
};

export const getDiscountCodes = async (_req: Request, res: Response) => {
  try {
    const codes = await prisma.discountCode.findMany({ orderBy: { createdAt: "desc" } });
    res.json(codes);
  } catch { res.status(500).json({ error: "Failed to fetch codes" }); }
};

export const validateDiscountCode = async (req: Request, res: Response) => {
  try {
    const { code } = req.body;
    const dc = await prisma.discountCode.findUnique({ where: { code: code.toUpperCase() } });
    if (!dc || !dc.active) return res.status(404).json({ error: "Invalid or inactive code" });
    if (dc.expiresAt && dc.expiresAt < new Date()) return res.status(400).json({ error: "Code has expired" });
    if (dc.usedCount >= dc.maxUses) return res.status(400).json({ error: "Code has reached max uses" });
    res.json({ valid: true, discount: dc.discount, code: dc.code });
  } catch { res.status(500).json({ error: "Failed to validate code" }); }
};

export const useDiscountCode = async (req: Request, res: Response) => {
  try {
    const { code } = req.body;
    const dc = await prisma.discountCode.findUnique({ where: { code: code.toUpperCase() } });
    if (!dc || !dc.active || dc.usedCount >= dc.maxUses) return res.status(400).json({ error: "Code not usable" });
    await prisma.discountCode.update({ where: { code: code.toUpperCase() }, data: { usedCount: { increment: 1 } } });
    res.json({ success: true });
  } catch { res.status(500).json({ error: "Failed to use code" }); }
};

export const deleteDiscountCode = async (req: Request, res: Response) => {
  try {
    await prisma.discountCode.delete({ where: { id: String(req.params.id) } });
    res.json({ message: "Deleted" });
  } catch { res.status(500).json({ error: "Failed to delete code" }); }
};

// ── EMAIL NOTIFICATIONS ──────────────────────────────────────────────────────

export const sendPromoEmail = async (req: Request, res: Response) => {
  try {
    const { eventId, discountCode } = req.body;
    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) return res.status(404).json({ error: "Event not found" });

    const users = await prisma.user.findMany({ where: { role: "user" }, select: { email: true, name: true } });
    const dateStr = new Date(event.date).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    const html = eventPromoTemplate(event.title, dateStr, event.location, discountCode);

    let sent = 0;
    for (const user of users) {
      const ok = await sendEmail(user.email, `🎉 Check out: ${event.title}`, html);
      if (ok) sent++;
    }
    res.json({ message: `Promo email sent to ${sent} users` });
  } catch { res.status(500).json({ error: "Failed to send promo emails" }); }
};

export const sendTicketConfirmEmail = async (userId: string, eventTitle: string, ticketCode: string, ticketType: string) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  const html = ticketConfirmTemplate(user.name, eventTitle, ticketCode, ticketType);
  await sendEmail(user.email, `🎟️ Booking Confirmed: ${eventTitle}`, html);
};
// ── PUSH NOTIFICATIONS (in-app) ──────────────────────────────────────────────

export const getNotifications = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    const notifications = await prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    res.json(notifications);
  } catch { res.status(500).json({ error: "Failed to fetch notifications" }); }
};

export const markNotificationRead = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    await prisma.notification.updateMany({ where: { userId, read: false }, data: { read: true } });
    res.json({ message: "Marked as read" });
  } catch { res.status(500).json({ error: "Failed to mark notifications" }); }
};

export const broadcastNotification = async (req: Request, res: Response) => {
  try {
    const { title, message, type = "promo" } = req.body;
    const users = await prisma.user.findMany({ where: { role: "user" }, select: { id: true } });
    await prisma.notification.createMany({
      data: users.map(u => ({ userId: u.id, title, message, type })),
    });
    res.json({ message: `Notification sent to ${users.length} users` });
  } catch { res.status(500).json({ error: "Failed to broadcast notification" }); }
};
