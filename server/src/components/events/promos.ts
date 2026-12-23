import { Request, Response } from "express";
import { prisma } from "../../shared/prisma";
import { currentUser, handle, isAdmin, toNumber } from "../../shared/http";
import { loadOwnedEvent } from "./service";

const owner = (fn: (req: Request, res: Response) => Promise<unknown>) => handle("events", fn);

// Organizer promo codes

export const listPromos = owner(async (req, res) => {
  let where: any = isAdmin(req) ? {} : { organizerId: currentUser(req).userId };
  if (req.query.eventId) {
    const eventId = String(req.query.eventId);
    // Event-scoped codes plus platform-wide codes (e.g. ADDIS20) that apply to every event.
    where = isAdmin(req) ? { OR: [{ eventId }, { eventId: null }] } : { OR: [{ ...where, eventId }, { eventId: null, organizerId: null }] };
  }
  res.json(await prisma.discountCode.findMany({ where, orderBy: { createdAt: "desc" } }));
});

export const createPromo = owner(async (req, res) => {
  const b = req.body || {};
  const code = String(b.code || "").trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,24}$/.test(code)) return res.status(400).json({ error: "Code must be 3-24 letters, numbers, - or _" });
  const percent = toNumber(b.discount), fixed = b.fixedAmount ? toNumber(b.fixedAmount) : null;
  if (!fixed && !(percent > 0 && percent <= 100)) return res.status(400).json({ error: "Enter a discount between 1% and 100%, or a fixed ETB amount" });
  if (!b.eventId) return res.status(400).json({ error: "Choose an event" });
  const event = await loadOwnedEvent(req, res, String(b.eventId));
  if (!event) return;
  if (await prisma.discountCode.findUnique({ where: { code } })) return res.status(409).json({ error: "That code already exists" });
  const promo = await prisma.discountCode.create({
    data: {
      code, discount: fixed ? 0 : percent, fixedAmount: fixed, tierName: b.tierName || null,
      maxUses: Math.max(1, Math.floor(toNumber(b.maxUses, 100))), expiresAt: b.expiresAt ? new Date(b.expiresAt) : null,
      eventId: event.id, organizerId: currentUser(req).userId,
    },
  });
  res.status(201).json(promo);
});

export const deletePromo = owner(async (req, res) => {
  const promo = await prisma.discountCode.findUnique({ where: { id: String(req.params.id) } });
  if (!promo) return res.status(404).json({ error: "Code not found" });
  if (!isAdmin(req) && promo.organizerId !== currentUser(req).userId) return res.status(403).json({ error: "Not your code" });
  await prisma.discountCode.delete({ where: { id: promo.id } });
  res.json({ deleted: true });
});

// Platform discount codes managed by admins (/api/promo/discounts)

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
    res.json(await prisma.discountCode.findMany({ orderBy: { createdAt: "desc" } }));
  } catch { res.status(500).json({ error: "Failed to fetch codes" }); }
};

export const validateDiscountCode = async (req: Request, res: Response) => {
  try {
    const dc = await prisma.discountCode.findUnique({ where: { code: req.body.code.toUpperCase() } });
    if (!dc || !dc.active) return res.status(404).json({ error: "Invalid or inactive code" });
    if (dc.expiresAt && dc.expiresAt < new Date()) return res.status(400).json({ error: "Code has expired" });
    if (dc.usedCount >= dc.maxUses) return res.status(400).json({ error: "Code has reached max uses" });
    res.json({ valid: true, discount: dc.discount, code: dc.code });
  } catch { res.status(500).json({ error: "Failed to validate code" }); }
};

export const useDiscountCode = async (req: Request, res: Response) => {
  try {
    const code = req.body.code.toUpperCase();
    const dc = await prisma.discountCode.findUnique({ where: { code } });
    if (!dc || !dc.active || dc.usedCount >= dc.maxUses) return res.status(400).json({ error: "Code not usable" });
    await prisma.discountCode.update({ where: { code }, data: { usedCount: { increment: 1 } } });
    res.json({ success: true });
  } catch { res.status(500).json({ error: "Failed to use code" }); }
};

export const deleteDiscountCode = async (req: Request, res: Response) => {
  try {
    await prisma.discountCode.delete({ where: { id: String(req.params.id) } });
    res.json({ message: "Deleted" });
  } catch { res.status(500).json({ error: "Failed to delete code" }); }
};
