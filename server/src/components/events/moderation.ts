import { Request, Response } from "express";
import { prisma } from "../../shared/prisma";
import { fail, trimmed } from "../../shared/http";
import { notifyUser, messageTemplate, eventModerationTemplate } from "../notifications";

export const ORGANIZER_INCLUDE = { organizer: { select: { id: true, name: true, orgName: true } } } as const;

export const hostName = (o?: { orgName?: string | null; name?: string | null } | null) => o?.orgName || o?.name || "Unknown host";

/** One event as the admin console lists it. */
export const adminEventRow = (e: any) => ({
  id: e.id,
  title: e.title,
  organizer: hostName(e.organizer),
  organizerId: e.organizerId ?? null,
  category: e.category,
  date: e.date,
  city: e.city,
  location: e.location,
  capacity: e.capacity,
  price: e.price,
  status: e.status,
  imageUrl: e.imageUrl ?? null,
  flagReason: e.flagReason ?? null,
  adminNote: e.adminNote ?? null,
});

export const listEvents = async (req: Request, res: Response) => {
  try {
    const status = trimmed(req.query.status), q = trimmed(req.query.q);
    const where: any = {};
    if (status) where.status = status === "published" ? "approved" : status;
    if (q) where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { organizer: { is: { OR: [{ name: { contains: q, mode: "insensitive" } }, { orgName: { contains: q, mode: "insensitive" } }] } } },
    ];
    const [events, pending] = await Promise.all([
      prisma.event.findMany({ where, orderBy: { date: "asc" }, take: 300, include: ORGANIZER_INCLUDE }),
      prisma.event.count({ where: { status: "pending" } }),
    ]);
    res.json({ pendingApprovals: pending, events: events.map(adminEventRow) });
  } catch (e) { fail(res, e, "Failed to load events"); }
};

export const getApprovals = async (_req: Request, res: Response) => {
  try {
    const [pending, flagged, approved, changes] = await Promise.all([
      prisma.event.count({ where: { status: "pending" } }),
      prisma.event.count({ where: { status: "flagged" } }),
      prisma.event.count({ where: { status: "approved" } }),
      prisma.event.count({ where: { status: "changes_requested" } }),
    ]);
    const events = await prisma.event.findMany({
      where: { status: { in: ["pending", "flagged", "approved", "changes_requested"] } },
      orderBy: { createdAt: "desc" }, take: 100, include: ORGANIZER_INCLUDE,
    });
    const rank: Record<string, number> = { pending: 0, flagged: 1, changes_requested: 2, approved: 3 };
    const sorted = [...events].sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9));
    res.json({ counts: { all: pending + flagged + approved + changes, pending, flagged, approved, changes }, events: sorted.map(adminEventRow) });
  } catch (e) { fail(res, e, "Failed to load approvals"); }
};

interface ModerationAction {
  status?: string;
  noteField?: "adminNote" | "flagReason";
  required?: boolean;
  clear?: boolean;
  title: (eventTitle: string) => string;
  message: (eventTitle: string, note: string) => string;
}

async function moderate(req: Request, res: Response, action: ModerationAction) {
  try {
    const id = String(req.params.id);
    const note = trimmed(req.body?.note ?? req.body?.reason);
    if (action.required && !note) return res.status(400).json({ error: "A note is required" });
    const event = await prisma.event.findUnique({ where: { id } });
    if (!event) return res.status(404).json({ error: "Event not found" });
    const data: any = {};
    if (action.status) data.status = action.status;
    if (action.clear) { data.flagReason = null; data.adminNote = null; }
    if (note && action.noteField) data[action.noteField] = note;
    const updated = await prisma.event.update({ where: { id }, data, include: ORGANIZER_INCLUDE });

    const title = action.title(event.title);
    const message = action.message(event.title, note);
    const status = action.status;
    const html = status === "approved" || status === "changes_requested" || status === "suspended"
      ? (name: string) => eventModerationTemplate(name, event.title, status, note)
      : (name: string) => messageTemplate(title, name, message);
    await notifyUser(event.organizerId, { title, message, type: "system", email: { subject: title, html } });
    res.json(adminEventRow(updated));
  } catch (e) { fail(res, e, "Moderation action failed"); }
}

export const approveEvent = (req: Request, res: Response) => moderate(req, res, {
  status: "approved", clear: true,
  title: (t) => `Event approved: ${t}`, message: (t) => `"${t}" has been approved and is now live on MELA.`,
});
export const requestChanges = (req: Request, res: Response) => moderate(req, res, {
  status: "changes_requested", noteField: "adminNote", required: true,
  title: (t) => `Changes requested: ${t}`, message: (t, n) => `Please update "${t}" before it can be published. Reviewer note: ${n}`,
});
export const suspendEvent = (req: Request, res: Response) => moderate(req, res, {
  status: "suspended", noteField: "flagReason",
  title: (t) => `Listing suspended: ${t}`, message: (t, n) => `"${t}" has been suspended by MELA moderation.${n ? ` Reason: ${n}` : ""}`,
});
export const requestPermit = (req: Request, res: Response) => moderate(req, res, {
  noteField: "adminNote",
  title: (t) => `Permit required: ${t}`, message: (t, n) => `Please upload a valid venue safety permit for "${t}".${n ? ` Note: ${n}` : ""}`,
});
export const flagEvent = (req: Request, res: Response) => moderate(req, res, {
  status: "flagged", noteField: "flagReason", required: true,
  title: (t) => `Listing flagged: ${t}`, message: (t, n) => `"${t}" has been flagged for review. Reason: ${n}`,
});
