import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

const m = vi.hoisted(() => ({
  eventFindUnique: vi.fn(), eventFindMany: vi.fn(), eventCount: vi.fn(),
  tierFindMany: vi.fn(), tierUpdateMany: vi.fn(),
  userFindUnique: vi.fn(),
  promoFindUnique: vi.fn(), promoUpdateMany: vi.fn(),
  regFindUnique: vi.fn(), regCreate: vi.fn(),
  txnFindUnique: vi.fn(), txnCreate: vi.fn(),
  notifCreate: vi.fn(), settingFindMany: vi.fn(), contactCreate: vi.fn(),
  followFindUnique: vi.fn(), followCreate: vi.fn(), followDelete: vi.fn(), followCount: vi.fn(),
}));
vi.mock("@prisma/client", () => ({
  PrismaClient: class {
    event = { findUnique: m.eventFindUnique, findMany: m.eventFindMany, count: m.eventCount };
    ticketTier = { findMany: m.tierFindMany, updateMany: m.tierUpdateMany };
    user = { findUnique: m.userFindUnique };
    discountCode = { findUnique: m.promoFindUnique, updateMany: m.promoUpdateMany };
    registration = { findUnique: m.regFindUnique, create: m.regCreate };
    transaction = { findUnique: m.txnFindUnique, create: m.txnCreate, findMany: vi.fn().mockResolvedValue([]), updateMany: vi.fn().mockResolvedValue({ count: 0 }) };
    notification = { create: m.notifCreate };
    setting = { findMany: m.settingFindMany, upsert: vi.fn().mockResolvedValue({}), deleteMany: vi.fn().mockResolvedValue({ count: 0 }), findUnique: vi.fn().mockResolvedValue(null) };
    contactMessage = { create: m.contactCreate };
    follow = { findUnique: m.followFindUnique, create: m.followCreate, delete: m.followDelete, count: m.followCount };
    $transaction = (fn: any) => fn(this);
  },
}));
vi.mock("../../src/components/notifications/email", async (orig) => ({ ...(await orig<any>()), sendEmail: vi.fn().mockResolvedValue({ ok: true }) }));
vi.mock("../../src/components/notifications/sms", async (orig) => ({ ...(await orig<any>()), sendSMS: vi.fn() }));
vi.mock("../../src/components/notifications/ticketNotice", () => ({ notifyTicketIssued: vi.fn().mockResolvedValue(undefined) }));

import { app } from "../../src/app";
import { computeQuote, generateTicketCode } from "../../src/components/ticketing";

const SECRET = process.env.JWT_SECRET || "mysecret_dev_only";
const token = jwt.sign({ userId: "u1", role: "attendee" }, SECRET);
const auth = { Authorization: `Bearer ${token}` };

const event = { id: "e1", title: "Midnight Modular", status: "approved", date: new Date(Date.now() + 5 * 86400000), organizerId: "o1" };
const tier = { id: "t1", eventId: "e1", name: "General Admission", price: 1800, capacity: 10, sold: 8, active: true };

beforeEach(() => {
  vi.clearAllMocks();
  process.env.CHAPA_SECRET_KEY = "CHASECK_TEST-unit";
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: "success", data: { checkout_url: "https://checkout.chapa.co/checkout/payment/abc" } }), { status: 200 })));
  m.eventFindUnique.mockResolvedValue(event);
  m.tierFindMany.mockResolvedValue([tier]);
  m.userFindUnique.mockResolvedValue({ name: "Elena", email: "e@x.co", phone: null });
  m.settingFindMany.mockResolvedValue([]); // defaults: 5% fee
  m.tierUpdateMany.mockResolvedValue({ count: 1 });
  m.regFindUnique.mockResolvedValue(null);
  m.txnFindUnique.mockResolvedValue(null);
  m.regCreate.mockImplementation(async ({ data }: any) => ({ id: "r1", ...data, event, tier }));
  m.txnCreate.mockImplementation(async ({ data }: any) => ({ id: "x1", ...data }));
  m.notifCreate.mockResolvedValue({});
});

describe("pure checkout helpers", () => {
  it("computes percent promo then fee on the discounted subtotal", () => {
    const q = computeQuote({ price: 1800, quantity: 2, feePercent: 5, promo: { code: "A", discount: 20, fixedAmount: null, tierName: null, maxUses: 5, usedCount: 0, expiresAt: null, active: true, eventId: null, organizerId: null } });
    expect(q).toEqual({ subtotal: 3600, discount: 720, fee: 144, total: 3024 });
  });
  it("ticket codes look like TKT-8942-MRQ", () => {
    expect(generateTicketCode()).toMatch(/^TKT-\d{4}-[A-Z]{3}$/);
  });
});

describe("POST /api/events/:id/register", () => {
  it("requires auth", async () => {
    expect((await request(app).post("/api/events/e1/register").send({})).status).toBe(401);
  });

  it("creates one PENDING registration with fee, a pending transaction and a Chapa checkout URL", async () => {
    const r = await request(app).post("/api/events/e1/register").set(auth)
      .send({ tierId: "t1", quantity: 2, gateway: "Telebirr", attendeeName: "Elena Rostova", attendeeEmail: "e@x.co" });
    expect(r.status).toBe(200);
    expect(r.body.registration.quantity).toBe(2);
    expect(r.body.registration.status).toBe("pending");
    expect(r.body.registration.totalAmount).toBe(3780); // 3600 + 5% fee 180
    expect(r.body.registration.feeAmount).toBe(180);
    expect(r.body.registration.ticketCode).toMatch(/^TKT-\d{4}-[A-Z]{3}$/);
    expect(r.body.transaction.reference).toMatch(/^TXN-\d{6}$/);
    expect(r.body.transaction.status).toBe("pending");
    expect(r.body.checkoutUrl).toContain("chapa.co");
    expect(m.regCreate).toHaveBeenCalledTimes(1);
    // atomic capacity guard: sold must be <= capacity - quantity
    expect(m.tierUpdateMany.mock.calls[0][0].where.sold).toEqual({ lte: 8 });
  });

  it("rejects overselling when the atomic reservation fails (race)", async () => {
    m.tierUpdateMany.mockResolvedValue({ count: 0 });
    const r = await request(app).post("/api/events/e1/register").set(auth).send({ tierId: "t1", quantity: 2, gateway: "Card" });
    expect(r.status).toBe(409);
    expect(m.regCreate).not.toHaveBeenCalled();
  });

  it("rejects when fewer tickets remain than requested", async () => {
    const r = await request(app).post("/api/events/e1/register").set(auth).send({ tierId: "t1", quantity: 3, gateway: "Card" });
    expect(r.status).toBe(409);
  });

  it("rejects events that are not approved", async () => {
    m.eventFindUnique.mockResolvedValue({ ...event, status: "pending" });
    const r = await request(app).post("/api/events/e1/register").set(auth).send({ tierId: "t1", quantity: 1, gateway: "Card" });
    expect(r.status).toBe(404);
  });

  it("applies a valid promo and increments usedCount", async () => {
    m.promoFindUnique.mockResolvedValue({ id: "p1", code: "ADDIS20", discount: 20, fixedAmount: null, tierName: null, maxUses: 10, usedCount: 1, expiresAt: null, active: true, eventId: null, organizerId: null });
    m.promoUpdateMany.mockResolvedValue({ count: 1 });
    const r = await request(app).post("/api/events/e1/register").set(auth).send({ tierId: "t1", quantity: 1, gateway: "Card", promoCode: "addis20" });
    expect(r.status).toBe(200);
    expect(r.body.registration.promoCode).toBe("ADDIS20");
    expect(r.body.registration.totalAmount).toBe(1512); // 1800 - 360 + 72
    expect(m.promoUpdateMany).toHaveBeenCalled();
  });

  it("rejects an expired promo", async () => {
    m.promoFindUnique.mockResolvedValue({ id: "p1", code: "OLD", discount: 10, fixedAmount: null, tierName: null, maxUses: 10, usedCount: 0, expiresAt: new Date(Date.now() - 1000), active: true, eventId: null, organizerId: null });
    const r = await request(app).post("/api/events/e1/register").set(auth).send({ tierId: "t1", quantity: 1, gateway: "Card", promoCode: "OLD" });
    expect(r.status).toBe(400);
  });

  it("returns 503 with a clear message when CHAPA_SECRET_KEY is missing", async () => {
    delete process.env.CHAPA_SECRET_KEY;
    const r = await request(app).post("/api/events/e1/register").set(auth).send({ tierId: "t1", quantity: 1 });
    expect(r.status).toBe(503);
    expect(r.body.error).toMatch(/CHAPA_SECRET_KEY/);
    expect(m.regCreate).not.toHaveBeenCalled();
  });
});

describe("public catalog", () => {
  it("POST /public/contact validates and stores", async () => {
    expect((await request(app).post("/api/public/contact").send({ name: "A" })).status).toBe(400);
    m.contactCreate.mockResolvedValue({ id: "c1" });
    const r = await request(app).post("/api/public/contact").send({ name: "A", email: "a@b.co", message: "hi" });
    expect(r.status).toBe(200);
  });

  it("GET /public/events shapes price, remaining and soldPercent from tiers", async () => {
    m.eventFindMany.mockResolvedValue([{ ...event, price: 0, capacity: 0, organizer: { id: "o1", name: "J", orgName: "Blue Note", kycStatus: "verified" },
      tiers: [{ ...tier, active: true }, { id: "t2", name: "VIP", price: 3500, capacity: 10, sold: 0, active: true }] }]);
    const r = await request(app).get("/api/public/events?sort=price-asc");
    expect(r.status).toBe(200);
    expect(r.body[0].price).toBe(1800);
    expect(r.body[0].remaining).toBe(12);
    expect(r.body[0].soldPercent).toBe(40);
    expect(r.body[0].organizer.orgName).toBe("Blue Note");
    // only approved + upcoming are queried
    expect(JSON.stringify(m.eventFindMany.mock.calls[0][0].where)).toContain("approved");
  });

  it("follow requires auth", async () => {
    expect((await request(app).post("/api/public/organizers/o1/follow")).status).toBe(401);
  });
});
