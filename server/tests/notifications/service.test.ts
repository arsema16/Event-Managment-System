import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";

const impl = vi.hoisted(() => ({
  notifyUser: vi.fn(), notifyMany: vi.fn(), notifyTicketIssued: vi.fn(), sendEmail: vi.fn(), sendSMS: vi.fn(),
  getEmailProvider: vi.fn(() => "none"), isEmailConfigured: vi.fn(() => false), getSmsProviderName: vi.fn(() => "none"), isSmsConfigured: vi.fn(() => false),
}));
vi.mock("../../src/components/notifications", () => ({ inProcess: impl }));

import { createNotificationsApp } from "../../src/notificationsService";

const app = createNotificationsApp();
beforeEach(() => { vi.clearAllMocks(); process.env.INTERNAL_API_KEY = "secret"; });

describe("notifications service", () => {
  it("serves /health without a key and without secrets", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, email: { configured: false, provider: "none" }, sms: { configured: false, provider: "none" } });
  });

  it("rejects a missing or wrong key with 401", async () => {
    const body = { to: "a@b.co", subject: "S", html: "<p>x</p>" };
    expect((await request(app).post("/internal/email").send(body)).status).toBe(401);
    expect((await request(app).post("/internal/email").set("x-internal-key", "wrong").send(body)).status).toBe(401);
    expect(impl.sendEmail).not.toHaveBeenCalled();
  });

  it("calls the implementation when the key is right", async () => {
    impl.sendEmail.mockResolvedValue({ ok: false, provider: "none", error: "not configured" });
    const res = await request(app).post("/internal/email").set("x-internal-key", "secret").send({ to: "a@b.co", subject: "S", html: "<p>x</p>" });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(false);
    expect(impl.sendEmail).toHaveBeenCalledWith("a@b.co", "S", "<p>x</p>");
  });

  it("routes the other endpoints to the implementation", async () => {
    impl.notifyUser.mockResolvedValue({ inApp: true });
    impl.sendSMS.mockResolvedValue({ ok: true, provider: "afromessage" });
    const key = { "x-internal-key": "secret" };
    expect((await request(app).post("/internal/notify").set(key).send({ userId: "u1", title: "T", message: "M" })).body).toEqual({ inApp: true });
    expect((await request(app).post("/internal/sms").set(key).send({ to: "0911223344", body: "hi" })).body.ok).toBe(true);
    await request(app).post("/internal/notify-many").set(key).send({ rows: [{ userId: "u1", title: "T", message: "M" }] }).expect(200);
    await request(app).post("/internal/ticket-issued").set(key).send({ registrationId: "r1" }).expect(200);
    expect(impl.notifyMany).toHaveBeenCalledWith([{ userId: "u1", title: "T", message: "M", type: undefined }]);
    expect(impl.notifyTicketIssued).toHaveBeenCalledWith("r1");
  });

  it("validates bodies", async () => {
    const key = { "x-internal-key": "secret" };
    expect((await request(app).post("/internal/email").set(key).send({ to: "a@b.co" })).status).toBe(400);
    expect((await request(app).post("/internal/notify-many").set(key).send({ rows: "x" })).status).toBe(400);
    expect((await request(app).post("/internal/ticket-issued").set(key).send({})).status).toBe(400);
  });

  it("fails closed when INTERNAL_API_KEY is not set", async () => {
    delete process.env.INTERNAL_API_KEY;
    const res = await request(app).post("/internal/email").set("x-internal-key", "").send({ to: "a@b.co", subject: "S", html: "h" });
    expect(res.status).toBe(503);
    expect(impl.sendEmail).not.toHaveBeenCalled();
  });
});
