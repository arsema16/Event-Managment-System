import { Request, Response } from "express";
import { prisma } from "../../shared/prisma";
import { currentUser, handle, isAdmin, toNumber } from "../../shared/http";
import { getSettings } from "../../shared/settings";
import { listAdminIds } from "../auth";
import { notifyMany } from "../notifications";
import { loadOwnedEvent, syncEventAggregates, validateTier, publishErrors, countOrdersForEvent } from "./service";

const owner = (fn: (req: Request, res: Response) => Promise<unknown>) => handle("events", fn);

const eventData = (b: any) => {
  const d: any = {};
  for (const k of ["title", "description", "location", "city", "category", "gate", "doorsOpen"]) if (typeof b[k] === "string") d[k] = b[k].trim();
  if (b.date) d.date = new Date(b.date);
  if (b.endDate !== undefined) d.endDate = b.endDate ? new Date(b.endDate) : null;
  if (b.imageUrl !== undefined) d.imageUrl = b.imageUrl || null;
  if (b.capacity !== undefined && b.capacity !== "") d.capacity = Math.max(0, Math.floor(toNumber(b.capacity)));
  if (b.highlights !== undefined) d.highlights = b.highlights;
  return d;
};

const tierData = (t: any) => ({
  name: t.name.trim(), description: t.description || null, price: toNumber(t.price),
  capacity: Math.floor(toNumber(t.capacity)), active: t.active !== false,
});

async function notifyPendingApproval(req: Request, event: any) {
  try {
    const me = currentUser(req).userId;
    const adminIds = await listAdminIds();
    await notifyMany([
      { userId: me, title: "Event submitted for review", message: `"${event.title}" is awaiting admin approval.` },
      ...adminIds.filter((id) => id !== me).map((id) => ({ userId: id, title: "New event awaiting approval", message: `"${event.title}" was submitted for review.` })),
    ]);
  } catch (e) { console.error("[events] notify failed", e); }
}

export const getEvent = owner(async (req, res) => {
  const event = await loadOwnedEvent(req, res, String(req.params.id), { tiers: { orderBy: { createdAt: "asc" } } });
  if (event) res.json(event);
});

async function saveEvent(req: Request, res: Response, existing: any | null) {
  const b = req.body || {};
  const settings = await getSettings();
  const incoming: any[] = Array.isArray(b.tiers) ? b.tiers : [];
  const data = eventData(b);
  if (!existing && !data.title) return res.status(400).json({ error: "Title is required" });
  const soldById: Record<string, number> = {};
  (existing?.tiers || []).forEach((t: any) => { soldById[t.id] = t.sold; });
  for (const t of incoming) {
    const err = validateTier(t, t.id ? soldById[t.id] || 0 : 0);
    if (err) return res.status(400).json({ error: err });
  }
  if (!existing) { data.date = data.date || new Date(Date.now() + 30 * 864e5); data.description = data.description || ""; data.location = data.location || ""; }
  if (data.date && isNaN(data.date.getTime())) return res.status(400).json({ error: "Invalid date" });
  if (data.imageUrl && data.imageUrl.length > 7_000_000) return res.status(400).json({ error: "Cover image is too large (max 5 MB)" });

  const publish = b.publish === true || b.action === "publish";
  let status: string = existing ? existing.status : "draft";
  if (publish) {
    const merged = { ...(existing || {}), ...data };
    const tiersForCheck = incoming.length ? incoming : existing?.tiers || [];
    const errs = publishErrors(merged, tiersForCheck);
    if (errs.length) return res.status(400).json({ error: errs.join(". "), errors: errs });
    // changes_requested always goes back to pending for re-review, never straight to approved
    if (existing?.status === "changes_requested") {
      status = "pending";
      data.adminNote = null; // clear the note once resubmitted
    } else {
      status = settings.requireEventApproval === "true" ? "pending" : "approved";
    }
  }
  data.status = status;

  let event: any;
  if (existing) {
    event = await prisma.event.update({ where: { id: existing.id }, data });
  } else {
    data.organizerId = currentUser(req).userId;
    if (data.capacity === undefined) data.capacity = 0;
    const active = incoming.filter((t) => t.active !== false);
    data.price = active.length ? Math.min(...active.map((t) => toNumber(t.price))) : 0;
    event = await prisma.event.create({ data });
  }

  // Tiers with an id are updated, the rest created. Removed tiers are deleted, or only deactivated if they have sales.
  if (Array.isArray(b.tiers)) {
    const keep = new Set(incoming.filter((t) => t.id).map((t) => t.id));
    for (const old of existing?.tiers || []) {
      if (keep.has(old.id)) continue;
      if (old.sold > 0) await prisma.ticketTier.update({ where: { id: old.id }, data: { active: false } });
      else await prisma.ticketTier.delete({ where: { id: old.id } });
    }
    for (const t of incoming) {
      if (t.id) await prisma.ticketTier.update({ where: { id: t.id }, data: tierData(t) });
      else await prisma.ticketTier.create({ data: { ...tierData(t), eventId: event.id } });
    }
  }
  await syncEventAggregates(event.id);
  if (status === "pending" && (!existing || existing.status !== "pending")) await notifyPendingApproval(req, event);
  const message = status === "pending" ? "Submitted for admin approval. It will go live once approved."
    : status === "approved" && publish ? "Event published and live on MELA Discovery." : existing ? "Changes saved." : "Draft saved.";
  return res.status(existing ? 200 : 201).json({ event, status, message });
}

export const createEvent = owner(async (req, res) => { await saveEvent(req, res, null); });

export const updateEvent = owner(async (req, res) => {
  const event = await loadOwnedEvent(req, res, String(req.params.id), { tiers: true });
  if (event) await saveEvent(req, res, event);
});

export const deleteEvent = owner(async (req, res) => {
  const event = await loadOwnedEvent(req, res, String(req.params.id));
  if (!event) return;
  if ((await countOrdersForEvent(event.id)) > 0) {
    await prisma.event.update({ where: { id: event.id }, data: { status: "suspended", adminNote: "Cancelled by organizer" } });
    return res.json({ deleted: false, cancelled: true, message: "Event has sales, so it was cancelled instead of deleted." });
  }
  await prisma.event.delete({ where: { id: event.id } });
  res.json({ deleted: true });
});

// Ticket tiers

export const addTier = owner(async (req, res) => {
  const event = await loadOwnedEvent(req, res, String(req.params.id));
  if (!event) return;
  const err = validateTier(req.body);
  if (err) return res.status(400).json({ error: err });
  const tier = await prisma.ticketTier.create({ data: { eventId: event.id, ...tierData(req.body) } });
  await syncEventAggregates(event.id);
  res.status(201).json(tier);
});

async function loadOwnedTier(req: Request, res: Response) {
  const tier: any = await prisma.ticketTier.findUnique({ where: { id: String(req.params.tierId) }, include: { event: true } });
  if (!tier) { res.status(404).json({ error: "Tier not found" }); return null; }
  if (!isAdmin(req) && tier.event.organizerId !== currentUser(req).userId) { res.status(403).json({ error: "This tier belongs to another organizer" }); return null; }
  return tier;
}

export const updateTier = owner(async (req, res) => {
  const tier = await loadOwnedTier(req, res);
  if (!tier) return;
  const merged = { name: tier.name, price: tier.price, capacity: tier.capacity, ...req.body };
  const err = validateTier(merged, tier.sold);
  if (err) return res.status(400).json({ error: err });
  const updated = await prisma.ticketTier.update({
    where: { id: tier.id },
    data: { name: String(merged.name).trim(), description: merged.description ?? tier.description, price: toNumber(merged.price), capacity: Math.floor(toNumber(merged.capacity)), ...(typeof req.body?.active === "boolean" ? { active: req.body.active } : {}) },
  });
  await syncEventAggregates(tier.eventId);
  res.json(updated);
});

export const deleteTier = owner(async (req, res) => {
  const tier = await loadOwnedTier(req, res);
  if (!tier) return;
  if (tier.sold > 0) return res.status(400).json({ error: "Tickets were already sold on this tier. Pause it instead." });
  await prisma.ticketTier.delete({ where: { id: tier.id } });
  await syncEventAggregates(tier.eventId);
  res.json({ deleted: true });
});

export const setTierActive = owner(async (req, res) => {
  const tier = await loadOwnedTier(req, res);
  if (!tier) return;
  const active = typeof req.body?.active === "boolean" ? req.body.active : !tier.active;
  const updated = await prisma.ticketTier.update({ where: { id: tier.id }, data: { active } });
  await syncEventAggregates(tier.eventId);
  res.json(updated);
});
