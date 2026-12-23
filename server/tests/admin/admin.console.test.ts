// Admin console contract tests (Prisma + email mocked; no database needed).
import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

const db = vi.hoisted(() => ({
  event: { findUnique: vi.fn(), update: vi.fn() },
  user: { findUnique: vi.fn(), update: vi.fn(), count: vi.fn() },
  notification: { create: vi.fn() },
  transaction: { findUnique: vi.fn(), update: vi.fn() },
  setting: { findMany: vi.fn(), upsert: vi.fn() },
}));
vi.mock("@prisma/client", () => ({
  PrismaClient: class {
    event = db.event; user = db.user; notification = db.notification; transaction = db.transaction; setting = db.setting;
  },
}));
vi.mock("../../src/components/notifications/email", async (orig) => ({ ...(await orig<any>()), sendEmail: vi.fn().mockResolvedValue({ ok: true, provider: "gmail" }) }));

const verifyAndApply = vi.hoisted(() => vi.fn());
vi.mock("../../src/components/payments/reconcile", async (orig) => ({ ...(await orig<any>()), verifyAndApply }));

import { app } from "../../src/app";
import { sendEmail } from "../../src/components/notifications/email";

const SECRET = process.env.JWT_SECRET || "mysecret_dev_only";
const admin = `Bearer ${jwt.sign({ userId: "a1", role: "admin" }, SECRET)}`;
const attendee = `Bearer ${jwt.sign({ userId: "u1", role: "attendee" }, SECRET)}`;

describe("admin console", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it("403 for non-admins on every new route", async () => {
    for (const [m, url] of [["get", "/api/admin/overview"], ["get", "/api/admin/users"], ["post", "/api/admin/events/e1/approve"], ["put", "/api/admin/settings"]] as const) {
      const r = await (request(app) as any)[m](url).set("Authorization", attendee);
      expect(r.status).toBe(403);
    }
  });

  it("approves an event and notifies the organizer", async () => {
    db.event.findUnique.mockResolvedValue({ id: "e1", title: "Expo", organizerId: "o1" });
    db.event.update.mockResolvedValue({ id: "e1", title: "Expo", status: "approved", organizer: { name: "Org" } });
    db.user.findUnique.mockResolvedValue({ id: "o1", name: "Org", email: "o@x.et" });
    const r = await request(app).post("/api/admin/events/e1/approve").set("Authorization", admin);
    expect(r.status).toBe(200);
    expect(db.event.update.mock.calls[0][0].data.status).toBe("approved");
    expect(db.notification.create).toHaveBeenCalledTimes(1);
    expect(sendEmail).toHaveBeenCalled();
  });

  it("request-changes requires a note and stores it", async () => {
    const bad = await request(app).post("/api/admin/events/e1/request-changes").set("Authorization", admin).send({});
    expect(bad.status).toBe(400);
    db.event.findUnique.mockResolvedValue({ id: "e1", title: "Expo", organizerId: "o1" });
    db.event.update.mockResolvedValue({ id: "e1", status: "changes_requested" });
    db.user.findUnique.mockResolvedValue(null);
    const ok = await request(app).post("/api/admin/events/e1/request-changes").set("Authorization", admin).send({ note: "Add venue permit" });
    expect(ok.status).toBe(200);
    expect(db.event.update.mock.calls[0][0].data).toMatchObject({ status: "changes_requested", adminNote: "Add venue permit" });
  });

  it("verifies organizer KYC", async () => {
    db.user.findUnique.mockResolvedValue({ id: "o1", role: "organizer", name: "Org", email: "o@x.et" });
    db.user.update.mockResolvedValue({ id: "o1", kycStatus: "verified" });
    const r = await request(app).post("/api/admin/organizers/o1/verify-kyc").set("Authorization", admin);
    expect(r.status).toBe(200);
    expect(db.user.update.mock.calls[0][0].data).toEqual({ kycStatus: "verified" });
    expect(db.notification.create).toHaveBeenCalled();
  });

  it("refuses to suspend the last admin or yourself", async () => {
    const self = await request(app).patch("/api/admin/users/a1").set("Authorization", admin).send({ status: "suspended" });
    expect(self.status).toBe(400);
    db.user.findUnique.mockResolvedValue({ id: "a2", role: "admin" });
    db.user.count.mockResolvedValue(1);
    const last = await request(app).patch("/api/admin/users/a2").set("Authorization", admin).send({ status: "suspended" });
    expect(last.status).toBe(400);
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("verifies only pending transactions", async () => {
    db.transaction.findUnique.mockResolvedValueOnce({ id: "t1", status: "settled" });
    expect((await request(app).post("/api/admin/transactions/t1/verify").set("Authorization", admin)).status).toBe(400);
    db.transaction.findUnique.mockResolvedValueOnce({ id: "t2", status: "pending", reference: "TXN-1", amount: 100, userId: "u1" });
    delete process.env.CHAPA_SECRET_KEY;
    expect((await request(app).post("/api/admin/transactions/t2/verify").set("Authorization", admin)).status).toBe(503);
    process.env.CHAPA_SECRET_KEY = "CHASECK_TEST-unit";
    db.transaction.findUnique.mockResolvedValueOnce({ id: "t2", status: "pending", reference: "TXN-1", amount: 100, userId: "u1" });
    db.transaction.findUnique.mockResolvedValueOnce({ id: "t2", status: "settled", reference: "TXN-1" });
    verifyAndApply.mockResolvedValue({ state: "success", found: true });
    const r = await request(app).post("/api/admin/transactions/t2/verify").set("Authorization", admin);
    expect(r.status).toBe(200);
    expect(r.body.status).toBe("settled");
    expect(verifyAndApply).toHaveBeenCalledWith("TXN-1");
  });

  it("validates and saves settings", async () => {
    expect((await request(app).put("/api/admin/settings").set("Authorization", admin).send({ platformFeePercent: 120 })).status).toBe(400);
    db.setting.findMany.mockResolvedValue([]);
    const r = await request(app).put("/api/admin/settings").set("Authorization", admin).send({ platformFeePercent: 7, enforce2fa: false });
    expect(r.status).toBe(200);
    expect(db.setting.upsert).toHaveBeenCalledTimes(2);
    expect(db.setting.upsert.mock.calls[0][0].create).toEqual({ key: "platformFeePercent", value: "7" });
  });
});
