import "dotenv/config";
import express from "express";
import cors from "cors";
import { prisma } from "./shared/prisma";
import { authRouter, authMiddleware, adminMiddleware, requireRole } from "./components/auth";
import { eventsRouter, setOrderCounter } from "./components/events";
import { ticketingRouter, orderCallbacks, countOrdersForEvent } from "./components/ticketing";
import { paymentsRouter, setOrderCallbacks, isPaymentConfigured } from "./components/payments";
import { createNotificationRoutes, isEmailConfigured, getEmailProvider, isSmsConfigured, getSmsProviderName, refreshNotificationStatus } from "./components/notifications";
import { scannerRouter } from "./components/scanner";
import { reportsRouter } from "./components/reports";
import { adminRouter } from "./components/admin";

export const app = express();

// Components that need each other in both directions are wired here instead of importing each other.
setOrderCallbacks(orderCallbacks);
setOrderCounter(countOrdersForEvent);

const allowedOrigins = [
  "http://127.0.0.1:3000",
  "http://127.0.0.1:3001",
  "http://localhost:3000",
  "http://localhost:5173",
  process.env.FRONTEND_URL,
].filter(Boolean) as string[];

app.use(cors({
  origin: (origin, callback) => {
    // Requests without an origin (curl, mobile apps, health checks) are allowed.
    if (!origin) return callback(null, true);
    if (allowedOrigins.some((o) => origin.startsWith(o))) return callback(null, true);
    if (origin.endsWith(".vercel.app")) return callback(null, true);
    callback(new Error(`CORS blocked: ${origin}`));
  },
  credentials: true,
}));

// The Chapa webhook needs the raw body, so payments is mounted before express.json().
app.use("/api", paymentsRouter);
app.use(express.json({ limit: "8mb" })); // cover images are sent as resized data URLs

app.use("/api", authRouter);
app.use("/api", createNotificationRoutes({
  authenticated: [authMiddleware],
  attendee: [authMiddleware, requireRole("attendee", "organizer", "admin")],
  admin: [authMiddleware, adminMiddleware],
}));
// Ticketing is mounted before events: its /events/my-registrations and /events/ticket/:code must win over /events/:id.
app.use("/api", ticketingRouter);
app.use("/api", eventsRouter);
app.use("/api", scannerRouter);
app.use("/api", reportsRouter);
app.use("/api", adminRouter);

app.get("/api/health", async (_req, res) => {
  let db = false;
  try { await prisma.$queryRaw`SELECT 1`; db = true; } catch { /* reported as db: false */ }
  await refreshNotificationStatus();
  res.json({
    ok: db,
    db,
    email: { configured: isEmailConfigured(), provider: getEmailProvider() },
    sms: { configured: isSmsConfigured(), provider: getSmsProviderName() },
    payments: { chapaConfigured: isPaymentConfigured() },
  });
});

app.get("/", (_req, res) => {
  res.send("MELA API is running...");
});
