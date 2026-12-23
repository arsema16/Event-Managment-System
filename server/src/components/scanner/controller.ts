import { Request, Response } from "express";
import { currentUser, handle, isAdmin, sumQuantity, toNumber } from "../../shared/http";
import { loadOwnedEvent, findEvent, eventScope } from "../events";
import {
  PAID_STATUSES, findRegistrations, findPaidRegistrations, findRegistrationByCode, findRegistrationById,
  countAdmitted, claimCheckIn, setCheckedIn, markCheckedInByCode,
} from "../ticketing";
import { pushLog, duplicateScans } from "./scanLog";

/** Accepts a plain ticket code or a ticket URL (as printed in a QR code) and returns the code. */
export const normalizeCode = (raw: unknown) => {
  let c = String(raw || "").trim();
  if (/^https?:\/\//i.test(c)) { try { c = new URL(c).pathname.split("/").filter(Boolean).pop() || c; } catch { /* keep the raw text */ } }
  try { c = decodeURIComponent(c); } catch { /* keep the raw text */ }
  return c.trim();
};

// One registration (one ticket code) is one scan: a 2-ticket order admits its whole party on the first scan.
export const scan = handle("scanner", async (req, res) => {
  const code = normalizeCode(req.body?.ticketCode);
  const wantEvent: string | undefined = req.body?.eventId || undefined;
  if (!code) return res.status(400).json({ error: "ticketCode is required" });
  const organizerId = currentUser(req).userId;
  const include = { event: true, user: { select: { name: true } } };

  let reg = await findRegistrationByCode(code, include);
  if (!reg && code !== code.toUpperCase()) reg = await findRegistrationByCode(code.toUpperCase(), include);

  const invalid = async (message: string, eventId?: string) => {
    pushLog({ at: new Date(), result: "invalid", ticketCode: code, eventId: eventId || wantEvent, organizerId, note: message });
    const id = eventId || wantEvent;
    const event = id ? await findEvent(id) : null;
    return res.json({ result: "invalid", message, ticketCode: code, checkedIn: id ? await countAdmitted(id) : 0, capacity: event?.capacity ?? 0 });
  };

  if (!reg) return invalid("Ticket not found");
  if (!isAdmin(req) && reg.event.organizerId !== organizerId) return invalid("Ticket not found");
  if (wantEvent && reg.eventId !== wantEvent) return invalid(`Ticket is for a different event (${reg.event.title})`, wantEvent);
  if (!PAID_STATUSES.includes(reg.status)) return invalid(`Ticket is ${reg.status}`, reg.eventId);

  const name = reg.attendeeName || reg.user?.name || "Guest";
  const base = { ticketCode: reg.ticketCode, attendeeName: name, tierName: reg.ticketType, quantity: reg.quantity, eventId: reg.eventId, eventTitle: reg.event.title, capacity: reg.event.capacity };
  const duplicate = async (at: Date | null) => {
    const time = at ? new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "";
    pushLog({ at: new Date(), result: "duplicate", ticketCode: reg.ticketCode, attendeeName: name, tierName: reg.ticketType, eventId: reg.eventId, organizerId, note: time ? `Already scanned ${time}` : "Already scanned" });
    return res.json({ result: "duplicate", message: "Already scanned", ...base, checkedAt: at, checkedIn: await countAdmitted(reg.eventId) });
  };
  if (reg.status === "checked-in") return duplicate(reg.checkedInAt);

  const now = new Date();
  if (!(await claimCheckIn(reg.id, now))) return duplicate(reg.checkedInAt);
  res.json({ result: "valid", message: "Valid Ticket — Entry Granted", ...base, checkedAt: now, checkedIn: await countAdmitted(reg.eventId) });
});

// Recent scans: valid ones come from the database, duplicates from the in-memory log.
export const scans = handle("scanner", async (req, res) => {
  const eventId = req.query.eventId ? String(req.query.eventId) : undefined;
  const limit = Math.min(50, Math.max(1, toNumber(req.query.limit, 15)));
  if (eventId && !(await loadOwnedEvent(req, res, eventId))) return;
  const where: any = { status: "checked-in", ...(eventId ? { eventId } : { event: eventScope(currentUser(req)) }) };
  const checked = await findRegistrations({ where, include: { user: { select: { name: true } } }, orderBy: { checkedInAt: "desc" }, take: limit });
  const items = [
    ...checked.map((r) => ({ result: "valid", ticketCode: r.ticketCode, attendeeName: r.attendeeName || r.user?.name || "Guest", tierName: r.ticketType, at: r.checkedInAt, note: null as string | null })),
    ...duplicateScans(currentUser(req).userId, eventId).map((l) => ({ result: l.result as string, ticketCode: l.ticketCode, attendeeName: l.attendeeName || "Unknown", tierName: l.tierName || "", at: l.at, note: l.note || null })),
  ].sort((a, b) => new Date(b.at as any).getTime() - new Date(a.at as any).getTime()).slice(0, limit);
  res.json({ scans: items });
});

export const scanStats = handle("scanner", async (req, res) => {
  const eventId = req.query.eventId ? String(req.query.eventId) : "";
  if (!eventId) return res.status(400).json({ error: "eventId is required" });
  const event = await loadOwnedEvent(req, res, eventId);
  if (!event) return;
  const regs = await findPaidRegistrations({ where: { eventId }, select: { quantity: true, status: true } });
  res.json({
    event: { id: event.id, title: event.title, gate: event.gate },
    checkedIn: sumQuantity(regs.filter((r) => r.status === "checked-in")),
    registered: sumQuantity(regs),
    capacity: event.capacity,
  });
});

// Manual check-in or undo from the attendee list.
export const setCheckIn = handle("scanner", async (req, res) => {
  const reg = await findRegistrationById(String(req.params.id), { event: true });
  if (!reg) return res.status(404).json({ error: "Registration not found" });
  if (!isAdmin(req) && reg.event.organizerId !== currentUser(req).userId) return res.status(403).json({ error: "Not your event" });
  if (!PAID_STATUSES.includes(reg.status)) return res.status(400).json({ error: "This ticket is cancelled or refunded" });
  const updated = await setCheckedIn(reg.id, req.body?.checkedIn !== false);
  res.json({ id: updated.id, status: updated.status, checkedInAt: updated.checkedInAt });
});

// Older admin-only endpoint: check a ticket in by code.
export const checkInByCode = async (req: Request, res: Response) => {
  try {
    const { ticketCode } = req.body;
    if (!ticketCode) return res.status(400).json({ error: "Ticket code required" });

    const include = { event: true, user: { select: { name: true, email: true } } };
    const registration = await findRegistrationByCode(ticketCode, include);

    if (!registration) return res.status(404).json({ error: "Ticket not found" });
    if (registration.status === "checked-in") return res.status(400).json({ error: "Already checked in", registration });
    if (registration.status !== "confirmed") return res.status(400).json({ error: `Ticket is ${registration.status}` });

    const updated = await markCheckedInByCode(ticketCode, include);
    res.json({ success: true, registration: updated });
  } catch {
    res.status(500).json({ error: "Check-in failed" });
  }
};
