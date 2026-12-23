import { Request, Response, NextFunction } from "express";

export type Role = "attendee" | "organizer" | "admin";
export type AuthUser = { userId: string; role: Role };

// Set on the request by the auth middleware.
export const currentUser = (req: Request) => (req as any).user as AuthUser;

export const isAdmin = (req: Request) => currentUser(req).role === "admin";

export const toNumber = (v: unknown, fallback = 0) =>
  v !== "" && v !== null && v !== undefined && Number.isFinite(Number(v)) ? Number(v) : fallback;

export const trimmed = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export const percentOf = (part: number, total: number) => (total ? Math.round((part / total) * 1000) / 10 : 0);

type Handler = (req: Request, res: Response) => Promise<unknown>;

// Wraps an async handler so an unexpected error becomes a 500 instead of an unhandled rejection.
export const handle = (tag: string, fn: Handler) => (req: Request, res: Response, _next: NextFunction) =>
  fn(req, res).catch((e) => {
    console.error(`[${tag}]`, e);
    if (!res.headersSent) res.status(500).json({ error: "Something went wrong" });
  });

// Logs the error and sends the 500 with a message the client can show.
export const fail = (res: Response, e: unknown, message: string) => {
  console.error(message, e);
  return res.status(500).json({ error: message });
};

// Legacy accounts used the role "user"; they count as attendees.
export const ATTENDEE_ROLES = ["attendee", "user"];

export const sumQuantity = (rows: { quantity: number }[]) => rows.reduce((s, r) => s + (r.quantity || 1), 0);
export const sumAmount = (rows: { totalAmount: number }[]) => rows.reduce((s, r) => s + (r.totalAmount || 0), 0);
