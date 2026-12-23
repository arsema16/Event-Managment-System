import { Request, Response } from "express";
import { prisma } from "../../shared/prisma";
import { ATTENDEE_ROLES, currentUser, fail, trimmed } from "../../shared/http";
import { messageTemplate, eventPromoTemplate } from "./email";
import { sendEmail, sendSMS, notifyMany } from "./transport";

const GROUPS: Record<string, string[]> = {
  tickets: ["ticket", "payment", "reminder"],
  events: ["event", "moderation", "promo", "info", "system"],
  organizer: ["checkin", "sales"],
};
const knownTypes = Object.values(GROUPS).flat();
const inGroup = (type: string, group: string) =>
  GROUPS[group].includes(type) || (group === "events" && !knownTypes.includes(type));

export const listMine = async (req: Request, res: Response) => {
  try {
    const group = String(req.query.group || "all");
    const all = await prisma.notification.findMany({ where: { userId: currentUser(req).userId }, orderBy: { createdAt: "desc" }, take: 200 });
    const counts = {
      all: all.length,
      unread: all.filter((n) => !n.read).length,
      tickets: all.filter((n) => inGroup(n.type, "tickets")).length,
      events: all.filter((n) => inGroup(n.type, "events")).length,
      organizer: all.filter((n) => inGroup(n.type, "organizer")).length,
    };
    const list = group === "all" || !GROUPS[group] ? all : all.filter((n) => inGroup(n.type, group));
    res.json({ notifications: list, counts });
  } catch (e) { fail(res, e, "Could not load notifications"); }
};

export const markRead = async (req: Request, res: Response) => {
  try {
    const { id } = req.body || {};
    const where: any = { userId: currentUser(req).userId, read: false };
    if (id) where.id = String(id);
    const r = await prisma.notification.updateMany({ where, data: { read: true } });
    res.json({ updated: r.count });
  } catch (e) { fail(res, e, "Could not update notifications"); }
};

export const remove = async (req: Request, res: Response) => {
  try {
    await prisma.notification.deleteMany({ where: { id: String(req.params.id), userId: currentUser(req).userId } });
    res.json({ message: "Deleted" });
  } catch (e) { fail(res, e, "Could not delete notification"); }
};

// Older bell-style endpoints under /api/promo.
export const listRecent = async (req: Request, res: Response) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: currentUser(req).userId },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    res.json(notifications);
  } catch { res.status(500).json({ error: "Failed to fetch notifications" }); }
};

export const markAllRead = async (req: Request, res: Response) => {
  try {
    await prisma.notification.updateMany({ where: { userId: currentUser(req).userId, read: false }, data: { read: true } });
    res.json({ message: "Marked as read" });
  } catch { res.status(500).json({ error: "Failed to mark notifications" }); }
};

export const broadcastToUsers = async (req: Request, res: Response) => {
  try {
    const { title, message, type = "promo" } = req.body;
    const users = await prisma.user.findMany({ where: { role: "user" }, select: { id: true } });
    await notifyMany(users.map((u) => ({ userId: u.id, title, message, type })));
    res.json({ message: `Notification sent to ${users.length} users` });
  } catch { res.status(500).json({ error: "Failed to broadcast notification" }); }
};

export const sendPromoEmail = async (req: Request, res: Response) => {
  try {
    const { eventId, discountCode } = req.body;
    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) return res.status(404).json({ error: "Event not found" });

    const users = await prisma.user.findMany({ where: { role: "user" }, select: { email: true, name: true } });
    const dateStr = new Date(event.date).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    const html = eventPromoTemplate(event.title, dateStr, event.location, discountCode, event.id);

    let sent = 0, failed = 0;
    let firstError: string | undefined;
    for (const user of users) {
      const r = await sendEmail(user.email, `Check out: ${event.title}`, html);
      if (r.ok) sent++; else { failed++; firstError ??= r.error; }
    }
    res.json({ message: `Promo email sent to ${sent} users${failed ? `, ${failed} failed (${firstError})` : ""}`, sent, failed, firstError });
  } catch { res.status(500).json({ error: "Failed to send promo emails" }); }
};

// Admin notification centre

const BROADCAST_LOG_KEY = "broadcastLog";

export const adminOverview = async (req: Request, res: Response) => {
  try {
    const adminId = currentUser(req).userId;
    const latest = (types: string[]) => prisma.notification.findFirst({ where: { type: { in: types } }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
    const [ticket, moderation, payment, failedTx, inbox, logRow] = await Promise.all([
      latest(["ticket"]), latest(["system", "moderation"]), latest(["payment"]),
      prisma.transaction.count({ where: { status: { in: ["failed", "pending"] } } }),
      prisma.notification.findMany({ where: { userId: adminId }, orderBy: { createdAt: "desc" }, take: 20 }),
      prisma.setting.findUnique({ where: { key: BROADCAST_LOG_KEY } }),
    ]);
    let broadcasts: unknown[] = [];
    try { broadcasts = logRow ? JSON.parse(logRow.value) : []; } catch { broadcasts = []; }
    const template = (name: string, category: string, channels: string[], last: { createdAt: Date } | null, failedCount = 0) => ({
      name, category, channels,
      status: failedCount > 0 ? `${failedCount} Retry Queued` : last ? "100% Delivered" : "No activity yet",
      tone: failedCount > 0 ? "warn" : last ? "ok" : "neutral",
      lastDispatched: last?.createdAt ?? null,
    });
    res.json({
      templates: [
        template("QR Ticket Delivery", "Booking", ["Email", "SMS", "In-App"], ticket),
        template("Event Approval / Rejection", "Moderation", ["Email", "In-App"], moderation),
        template("Payment Failure Alert", "Payments", ["SMS", "In-App"], payment, failedTx),
      ],
      inbox, broadcasts,
    });
  } catch (e) { fail(res, e, "Failed to load notifications"); }
};

type Delivery = { attempted: number; sent: number; failed: number; firstError?: string };

export const adminBroadcast = async (req: Request, res: Response) => {
  try {
    const title = trimmed(req.body?.title), message = trimmed(req.body?.message), audience = trimmed(req.body?.audience) || "all";
    const channels: string[] = Array.isArray(req.body?.channels) ? req.body.channels : [];
    if (!title || !message) return res.status(400).json({ error: "Title and message are required" });
    if (!["all", "attendees", "organizers"].includes(audience)) return res.status(400).json({ error: "Invalid audience" });
    const roles = audience === "attendees" ? ATTENDEE_ROLES : audience === "organizers" ? ["organizer"] : [...ATTENDEE_ROLES, "organizer"];
    const users = await prisma.user.findMany({ where: { role: { in: roles }, status: "active" }, select: { id: true, name: true, email: true, phone: true } });
    await notifyMany(users.map((u) => ({ userId: u.id, title, message, type: "promo" })));

    const delivery: Record<string, Delivery> = {};
    // Sends in batches of five so a large audience does not open hundreds of connections at once.
    const deliver = async (channel: "email" | "sms", targets: typeof users, send: (u: (typeof users)[number]) => Promise<{ ok: boolean; error?: string }>) => {
      const d: Delivery = (delivery[channel] = { attempted: targets.length, sent: 0, failed: 0 });
      for (let i = 0; i < targets.length; i += 5) {
        await Promise.all(targets.slice(i, i + 5).map(async (u) => {
          const r = await send(u).catch((e: any) => ({ ok: false, error: e?.message || String(e) }));
          if (r.ok) d.sent++; else { d.failed++; d.firstError ??= r.error; }
        }));
      }
    };
    if (channels.includes("email")) await deliver("email", users.filter((u) => u.email), (u) => sendEmail(u.email, title, messageTemplate(title, u.name, message)));
    if (channels.includes("sms")) {
      const withPhone = users.filter((u) => u.phone);
      if (!withPhone.length) delivery.sms = { attempted: 0, sent: 0, failed: 0, firstError: "No recipients have a phone number" };
      else await deliver("sms", withPhone, (u) => sendSMS(u.phone!, `MELA: ${title} - ${message}`.slice(0, 300)));
    }

    const entry = { title, message, audience, channels, recipients: users.length, sentAt: new Date().toISOString(), delivery };
    try {
      const row = await prisma.setting.findUnique({ where: { key: BROADCAST_LOG_KEY } });
      const log = row ? JSON.parse(row.value) : [];
      const value = JSON.stringify([entry, ...(Array.isArray(log) ? log : [])].slice(0, 20));
      await prisma.setting.upsert({ where: { key: BROADCAST_LOG_KEY }, update: { value }, create: { key: BROADCAST_LOG_KEY, value } });
    } catch (e) { console.error("[notifications] broadcast log failed", e); }
    res.json(entry);
  } catch (e) { fail(res, e, "Failed to send broadcast"); }
};
