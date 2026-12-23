import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { Role, AuthUser } from "../../shared/http";

export const SECRET = process.env.JWT_SECRET || "mysecret_dev_only";

// Legacy accounts used role "user" - treat them as attendees.
export const normalizeRole = (role?: string): Role =>
  role === "admin" || role === "organizer" ? role : "attendee";

export const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ error: "No token" });
  try {
    const decoded = jwt.verify(token, SECRET) as { userId: string; role: string };
    (req as any).user = { userId: decoded.userId, role: normalizeRole(decoded.role) };
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
};

/** Allows only the listed roles. Use after authMiddleware. */
export const requireRole = (...roles: Role[]) =>
  (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    if (!user || !roles.includes(user.role)) return res.status(403).json({ error: "Forbidden for your role" });
    next();
  };

export const adminMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const user = (req as any).user;
  if (!user || user.role !== "admin") return res.status(403).json({ error: "Admins only" });
  next();
};

export const organizerMiddleware = requireRole("organizer", "admin");

/** For public routes: the caller's identity when a valid token is sent, otherwise null. */
export const optionalUser = (req: Request): AuthUser | null => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, SECRET) as { userId: string; role: string };
    return { userId: decoded.userId, role: normalizeRole(decoded.role) };
  } catch {
    return null;
  }
};
