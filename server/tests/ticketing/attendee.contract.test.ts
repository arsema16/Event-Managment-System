import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

const db = vi.hoisted(() => ({
  regFindMany: vi.fn(), wishFindMany: vi.fn(), wishDeleteMany: vi.fn(),
  userFind: vi.fn(), userUpdate: vi.fn(),
  notifFindMany: vi.fn(), notifUpdateMany: vi.fn(),
}));
vi.mock("@prisma/client", () => ({
  PrismaClient: class {
    registration = { findMany: db.regFindMany };
    wishlist = { findMany: db.wishFindMany, deleteMany: db.wishDeleteMany };
    user = { findUnique: db.userFind, update: db.userUpdate };
    notification = { findMany: db.notifFindMany, updateMany: db.notifUpdateMany };
  },
}));

import { app } from "../../src/app";

const SECRET = process.env.JWT_SECRET || "mysecret_dev_only";
const auth = { Authorization: `Bearer ${jwt.sign({ userId: "u1", role: "attendee" }, SECRET)}` };
const future = new Date(Date.now() + 5 * 864e5);
const past = new Date(Date.now() - 5 * 864e5);
const reg = (o: any) => ({
  id: "r1", userId: "u1", eventId: "e1", quantity: 2, totalAmount: 2400, feeAmount: 0, status: "confirmed",
  ticketCode: "TKT-8942-MRQ", ticketType: "General", paymentMethod: "Telebirr", createdAt: new Date(),
  event: { id: "e1", title: "Jazz", date: future, location: "Bole", city: "Addis Ababa", price: 1200, category: "Music" },
  tier: { name: "VIP" }, transactions: [{ reference: "TXN-994021", gateway: "Telebirr", status: "settled" }], ...o,
});

beforeEach(() => vi.clearAllMocks());

describe("attendee API", () => {
  it("401 without a token", async () => {
    expect((await request(app).get("/api/attendee/tickets")).status).toBe(401);
  });

  it("computes ticket counts from real registrations", async () => {
    db.regFindMany.mockResolvedValue([
      reg({}),
      reg({ id: "r2", ticketCode: "B", quantity: 1, status: "checked-in", event: { ...reg({}).event, date: past } }),
    ]);
    const r = await request(app).get("/api/attendee/tickets").set(auth);
    expect(r.status).toBe(200);
    expect(r.body.counts).toMatchObject({ orders: 2, passes: 3, active: 1, past: 1 });
    expect(r.body.tickets[0].bookingRef).toBe("MELA-94021");
  });

  it("dashboard stats exclude refunded orders", async () => {
    db.regFindMany.mockResolvedValue([reg({}), reg({ id: "r3", status: "refunded", quantity: 5 })]);
    db.wishFindMany.mockResolvedValue([{ event: { tiers: [{ capacity: 100, sold: 90 }] } }, { event: { tiers: [{ capacity: 100, sold: 5 }] } }]);
    db.userFind.mockResolvedValue({ name: "Elena" });
    const r = await request(app).get("/api/attendee/dashboard").set(auth);
    expect(r.body.stats).toMatchObject({ totalTickets: 2, upcomingCount: 1, savedCount: 2, sellingFastCount: 1, allActive: true });
  });

  it("history filters by status and search", async () => {
    db.regFindMany.mockResolvedValue([reg({}), reg({ id: "r4", status: "refunded", event: { ...reg({}).event, title: "Tasting" } })]);
    const r = await request(app).get("/api/attendee/history?status=refunded&q=tast").set(auth);
    expect(r.body.bookings).toHaveLength(1);
    expect(r.body.bookings[0].status).toBe("refunded");
  });

  it("removes a saved event for the caller only", async () => {
    db.wishDeleteMany.mockResolvedValue({ count: 1 });
    const r = await request(app).delete("/api/attendee/saved/e9").set(auth);
    expect(r.status).toBe(200);
    expect(db.wishDeleteMany).toHaveBeenCalledWith({ where: { userId: "u1", eventId: "e9" } });
  });

  it("validates password change", async () => {
    db.userFind.mockResolvedValue({ id: "u1", password: await bcrypt.hash("Password123!", 4) });
    const short = await request(app).put("/api/attendee/password").set(auth).send({ currentPassword: "Password123!", newPassword: "abc" });
    expect(short.status).toBe(400);
    const wrong = await request(app).put("/api/attendee/password").set(auth).send({ currentPassword: "nope", newPassword: "NewPassword1!" });
    expect(wrong.body.error).toMatch(/incorrect/);
    db.userUpdate.mockResolvedValue({});
    const ok = await request(app).put("/api/attendee/password").set(auth).send({ currentPassword: "Password123!", newPassword: "NewPassword1!" });
    expect(ok.status).toBe(200);
  });

  it("rejects bad profile input and maps prefs", async () => {
    const bad = await request(app).put("/api/attendee/profile").set(auth).send({ name: "A" });
    expect(bad.status).toBe(400);
    db.userUpdate.mockResolvedValue({ id: "u1", name: "Elena", email: "e@x", prefEmail: true, prefSms: true, prefPush: false });
    const ok = await request(app).put("/api/attendee/profile").set(auth).send({ name: "Elena", prefs: { reminders: true, lowStock: false } });
    expect(ok.status).toBe(200);
    expect(db.userUpdate.mock.calls[0][0].data).toMatchObject({ prefEmail: true, prefSms: true, prefPush: false });
  });

  it("marks all notifications read", async () => {
    db.notifUpdateMany.mockResolvedValue({ count: 4 });
    const r = await request(app).put("/api/attendee/notifications/read").set(auth).send({});
    expect(r.body.updated).toBe(4);
    expect(db.notifUpdateMany.mock.calls[0][0].where).toEqual({ userId: "u1", read: false });
  });
});
