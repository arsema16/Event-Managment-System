import "dotenv/config";
import crypto from "crypto";
import express, { NextFunction, Request, Response } from "express";
import { inProcess } from "./components/notifications";

// Standalone notifications service. The API calls it over HTTP when NOTIFICATIONS_URL is set.
const isText = (v: unknown, max = 100_000): v is string => typeof v === "string" && v.length > 0 && v.length <= max;

function requireKey(req: Request, res: Response, next: NextFunction) {
  const expected = process.env.INTERNAL_API_KEY;
  if (!expected) return void res.status(503).json({ error: "INTERNAL_API_KEY is not set" });
  const given = Buffer.from(String(req.header("x-internal-key") || ""));
  const want = Buffer.from(expected);
  if (given.length !== want.length || !crypto.timingSafeEqual(given, want)) return void res.status(401).json({ error: "Invalid internal key" });
  next();
}

const bad = (res: Response, message: string) => res.status(400).json({ error: message });

export function createNotificationsApp() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  app.get("/health", (_req, res) => {
    res.json({
      ok: true,
      email: { configured: inProcess.isEmailConfigured(), provider: inProcess.getEmailProvider() },
      sms: { configured: inProcess.isSmsConfigured(), provider: inProcess.getSmsProviderName() },
    });
  });

  app.use("/internal", requireKey);

  app.post("/internal/notify", async (req, res) => {
    const b = req.body ?? {};
    if (!isText(b.userId, 100) || !isText(b.title, 300) || !isText(b.message, 5000)) return bad(res, "userId, title and message are required");
    if (b.email !== undefined && !(isText(b.email?.subject, 300) && isText(b.email?.html))) return bad(res, "email needs a subject and html");
    if (b.sms !== undefined && !isText(b.sms, 1000)) return bad(res, "sms must be text");
    res.json(await inProcess.notifyUser(b.userId, {
      title: b.title, message: b.message, type: typeof b.type === "string" ? b.type : undefined, email: b.email, sms: b.sms,
    }));
  });

  app.post("/internal/notify-many", async (req, res) => {
    const rows = req.body?.rows;
    if (!Array.isArray(rows) || rows.length > 10_000) return bad(res, "rows must be an array of at most 10000 items");
    if (!rows.every((r) => r && isText(r.userId, 100) && isText(r.title, 300) && isText(r.message, 5000))) return bad(res, "each row needs userId, title and message");
    try {
      await inProcess.notifyMany(rows.map((r) => ({ userId: r.userId, title: r.title, message: r.message, type: typeof r.type === "string" ? r.type : undefined })));
      res.json({ ok: true });
    } catch (e: any) {
      console.error(`[NOTIFY] notifyMany failed: ${e?.message || e}`);
      res.status(500).json({ ok: false, error: "Could not store notifications" });
    }
  });

  app.post("/internal/ticket-issued", async (req, res) => {
    if (!isText(req.body?.registrationId, 100)) return bad(res, "registrationId is required");
    await inProcess.notifyTicketIssued(req.body.registrationId);
    res.json({ ok: true });
  });

  app.post("/internal/email", async (req, res) => {
    const { to, subject, html } = req.body ?? {};
    if (!isText(to, 320) || !isText(subject, 300) || !isText(html)) return bad(res, "to, subject and html are required");
    res.json(await inProcess.sendEmail(to, subject, html));
  });

  app.post("/internal/sms", async (req, res) => {
    const { to, body } = req.body ?? {};
    if (!isText(to, 32) || !isText(body, 1000)) return bad(res, "to and body are required");
    res.json(await inProcess.sendSMS(to, body));
  });

  return app;
}

if (require.main === module) {
  if (!process.env.INTERNAL_API_KEY) {
    console.error("INTERNAL_API_KEY is not set; the notifications service will not start.");
    process.exit(1);
  }
  const port = process.env.PORT || 4000;
  createNotificationsApp().listen(port, () => console.log(`Notifications service running on port ${port}`));
}
