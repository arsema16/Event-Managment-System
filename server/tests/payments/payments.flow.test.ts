// Chapa payment flow: initiate, verify/settle (idempotent), webhook signature, failure release, free orders, 503.
// Prisma is replaced by a tiny stateful in-memory fake; Chapa is mocked through global fetch.
import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import crypto from "crypto";

const db = vi.hoisted(() => {
  const st: any = { tiers: [], regs: [], txns: [], promos: [], settings: [], events: [], users: [] };
  const match = (row: any, where: any = {}): boolean => Object.entries(where).every(([k, c]: any) => {
    if (c && typeof c === "object" && !(c instanceof Date)) {
      if ("lte" in c && !(row[k] <= c.lte)) return false;
      if ("gte" in c && !(row[k] >= c.gte)) return false;
      if ("lt" in c && !(row[k] < c.lt)) return false;
      if ("gt" in c && !(row[k] > c.gt)) return false;
      if ("in" in c && !c.in.includes(row[k])) return false;
      return true;
    }
    return row[k] === c;
  });
  const apply = (row: any, data: any) => {
    for (const [k, v] of Object.entries(data) as any) {
      if (v && typeof v === "object" && "increment" in v) row[k] += v.increment;
      else if (v && typeof v === "object" && "decrement" in v) row[k] -= v.decrement;
      else row[k] = v;
    }
  };
  const table = (name: string, extra: any = {}) => ({
    findUnique: async ({ where, include }: any) => {
      const [k, v] = Object.entries(where)[0] as any;
      const r = st[name].find((x: any) => x[k] === v) ?? null;
      if (r && include?.registration) return { ...r, registration: st.regs.find((x: any) => x.id === r.registrationId) ?? null };
      return r;
    },
    findMany: async ({ where }: any = {}) => st[name].filter((r: any) => match(r, where)),
    updateMany: async ({ where, data }: any) => { const rows = st[name].filter((r: any) => match(r, where)); rows.forEach((r: any) => apply(r, data)); return { count: rows.length }; },
    deleteMany: async ({ where }: any) => { const n = st[name].length; st[name] = st[name].filter((r: any) => !match(r, where)); return { count: n - st[name].length }; },
    create: async ({ data }: any) => { const r = { id: `${name}${st[name].length + 1}`, createdAt: new Date(), ...data }; st[name].push(r); return r; },
    ...extra,
  });
  return { st, table, notify: vi.fn(async () => undefined) };
});
vi.mock("@prisma/client", () => ({
  PrismaClient: class {
    ticketTier = db.table("tiers");
    registration = db.table("regs", { create: async ({ data }: any) => { const r = { id: `r${db.st.regs.length + 1}`, ...data }; db.st.regs.push(r); return { ...r, event: db.st.events[0], tier: db.st.tiers[0] }; } });
    transaction = db.table("txns");
    discountCode = db.table("promos");
    event = db.table("events");
    user = db.table("users");
    setting = { ...db.table("settings"), findMany: async () => [], upsert: async ({ where, create }: any) => { db.st.settings.push({ key: where.key, ...create }); return {}; }, findUnique: async ({ where }: any) => db.st.settings.find((s: any) => s.key === where.key) ?? null };
    $transaction = (fn: any) => fn(this);
  },
}));
vi.mock("../../src/components/notifications/ticketNotice", () => ({ notifyTicketIssued: db.notify }));

import { app } from "../../src/app";
import { verifyWebhookSignature, mapChapaMethod, cleanPhone, cleanTitle, cleanDescription } from "../../src/components/payments/chapa";
import { expireStalePending } from "../../src/components/payments";

const SECRET = process.env.JWT_SECRET || "mysecret_dev_only";
const auth = { Authorization: `Bearer ${jwt.sign({ userId: "u1", role: "attendee" }, SECRET)}` };
const other = { Authorization: `Bearer ${jwt.sign({ userId: "u2", role: "attendee" }, SECRET)}` };
const json = (body: any, status = 200) => new Response(JSON.stringify(body), { status });
const initOk = () => json({ status: "success", data: { checkout_url: "https://checkout.chapa.co/checkout/payment/x" } });
const verifyBody = (status: string, method = "telebirr", ref = "") => json({ status: "success", data: { status: status.toUpperCase(), payment_method: method, merchant_reference: ref } });

let fetchMock: any;
const order = (extra: any = {}) => request(app).post("/api/events/e1/register").set(auth).send({ tierId: "t1", quantity: 2, attendeeName: "Elena Rostova", attendeeEmail: "e@x.co", ...extra });
const verify = (ref: string, a = auth) => request(app).get(`/api/payments/verify/${ref}`).set(a);

beforeEach(() => {
  process.env.CHAPA_SECRET_KEY = "CHASECK_TEST-unit";
  delete process.env.CHAPA_WEBHOOK_SECRET;
  Object.assign(db.st, {
    events: [{ id: "e1", title: "Timkat Festival", status: "approved", date: new Date(Date.now() + 5 * 86400000), organizerId: "o1" }],
    tiers: [{ id: "t1", eventId: "e1", name: "General", price: 1000, capacity: 10, sold: 0, active: true }],
    regs: [], txns: [], settings: [], promos: [],
    users: [{ id: "u1", name: "Elena Rostova", email: "e@x.co", phone: "0911223344" }],
  });
  db.notify.mockClear();
  fetchMock = vi.fn().mockImplementation(async () => initOk());
  vi.stubGlobal("fetch", fetchMock);
});

describe("initiate order", () => {
  it("reserves capacity, creates pending rows and sends the right payload to Chapa", async () => {
    const r = await order();
    expect(r.status).toBe(200);
    expect(r.body.checkoutUrl).toContain("chapa");
    expect(db.st.tiers[0].sold).toBe(2);
    expect(db.st.regs[0]).toMatchObject({ status: "pending", totalAmount: 2100, feeAmount: 100 });
    expect(db.st.txns[0]).toMatchObject({ status: "pending", gateway: "Chapa", amount: 2100 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.chapa.global/v2/payments/hosted");
    expect(init.headers.Authorization).toBe("Bearer CHASECK_TEST-unit");
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ amount: 210000, currency: "ETB", merchant_reference: db.st.txns[0].reference, customer: { first_name: "Elena", last_name: "Rostova", phone_number: "251911223344" } });
    expect(init.headers["Idempotency-Key"]).toContain(db.st.txns[0].reference);
    // Chapa v2 only accepts https return URLs; the test app URL is http, so none is sent.
    expect(body.return_url).toBeUndefined();
    expect(body.customization.title.length).toBeLessThanOrEqual(16);
    expect(db.notify).not.toHaveBeenCalled();
  });

  it("rolls back capacity, promo usage and statuses when Chapa fails", async () => {
    db.st.promos = [{ id: "p1", code: "ADDIS10", discount: 10, fixedAmount: null, tierName: null, maxUses: 5, usedCount: 0, expiresAt: null, active: true, eventId: null, organizerId: null }];
    fetchMock.mockResolvedValue(json({ message: { amount: ["Amount is invalid"] }, status: "failed" }, 400));
    const r = await order({ promoCode: "addis10" });
    expect(r.status).toBe(502);
    expect(r.body.error).toContain("Amount is invalid");
    expect(db.st.tiers[0].sold).toBe(0);
    expect(db.st.promos[0].usedCount).toBe(0);
    expect(db.st.regs[0].status).toBe("cancelled");
    expect(db.st.txns[0].status).toBe("failed");
  });

  it("rolls back on a network error", async () => {
    fetchMock.mockRejectedValue(new Error("ECONNRESET"));
    const r = await order();
    expect(r.status).toBe(502);
    expect(db.st.tiers[0].sold).toBe(0);
  });

  it("returns 503 without CHAPA_SECRET_KEY and creates nothing", async () => {
    delete process.env.CHAPA_SECRET_KEY;
    const r = await order();
    expect(r.status).toBe(503);
    expect(r.body.error).toBe("Payments are not configured yet (CHAPA_SECRET_KEY missing)");
    expect(db.st.regs).toHaveLength(0);
    expect(db.st.tiers[0].sold).toBe(0);
  });

  it("confirms free orders immediately without calling Chapa", async () => {
    db.st.tiers[0].price = 0;
    const r = await order();
    expect(r.status).toBe(200);
    expect(r.body.free).toBe(true);
    expect(db.st.regs[0].status).toBe("confirmed");
    expect(db.st.txns[0]).toMatchObject({ status: "settled", amount: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(db.notify).toHaveBeenCalledTimes(1);
  });
});

describe("verify and settle", () => {
  it("settles once even when called repeatedly and concurrently, and records the Chapa method", async () => {
    await order();
    const ref = db.st.txns[0].reference;
    fetchMock.mockImplementation(async () => verifyBody("success", "Telebirr", ref));
    const rs = await Promise.all([verify(ref), verify(ref), verify(ref)]);
    rs.forEach((r) => expect(r.body.state).toBe("success"));
    expect(db.st.txns[0]).toMatchObject({ status: "settled", gateway: "Telebirr" });
    expect(db.st.regs[0]).toMatchObject({ status: "confirmed", paymentMethod: "Telebirr" });
    expect(db.st.tiers[0].sold).toBe(2);
    expect(db.notify).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls.some(([u]: any) => String(u).endsWith(`/payments/${ref}/verify`))).toBe(true);
  });

  it("keeps the order pending while Chapa says pending", async () => {
    await order();
    const ref = db.st.txns[0].reference;
    fetchMock.mockImplementation(async () => verifyBody("pending", "", ref));
    expect((await verify(ref)).body.state).toBe("pending");
    expect(db.st.regs[0].status).toBe("pending");
  });

  it("a failed payment cancels the order and releases capacity + promo usage", async () => {
    db.st.promos = [{ id: "p1", code: "ADDIS10", discount: 10, fixedAmount: null, tierName: null, maxUses: 5, usedCount: 0, expiresAt: null, active: true, eventId: null, organizerId: null }];
    await order({ promoCode: "ADDIS10" });
    expect(db.st.tiers[0].sold).toBe(2);
    expect(db.st.promos[0].usedCount).toBe(1);
    const ref = db.st.txns[0].reference;
    fetchMock.mockImplementation(async () => verifyBody("failed", "", ref));
    expect((await verify(ref)).body.state).toBe("failed");
    expect((await verify(ref)).body.state).toBe("failed"); // idempotent release
    expect(db.st.tiers[0].sold).toBe(0);
    expect(db.st.promos[0].usedCount).toBe(0);
    expect(db.st.txns[0].status).toBe("failed");
    expect(db.st.regs[0].status).toBe("cancelled");
    expect(db.notify).not.toHaveBeenCalled();
  });

  it("only the buyer (or an admin) can verify", async () => {
    await order();
    const ref = db.st.txns[0].reference;
    expect((await verify(ref, other)).status).toBe(403);
    expect((await request(app).get(`/api/payments/verify/${ref}`)).status).toBe(401);
    expect((await verify("TXN-000000")).status).toBe(404);
  });

  it("expires pending orders older than 30 minutes and releases capacity", async () => {
    await order();
    db.st.txns[0].createdAt = new Date(Date.now() - 31 * 60000);
    fetchMock.mockImplementation(async () => verifyBody("pending", "", db.st.txns[0].reference));
    expect(await expireStalePending()).toBe(1);
    expect(db.st.tiers[0].sold).toBe(0);
    expect(db.st.regs[0].status).toBe("cancelled");
  });
});

describe("webhook", () => {
  const post = (body: any, headers: Record<string, string> = {}) =>
    request(app).post("/api/payments/chapa/webhook").set("Content-Type", "application/json").set(headers).send(JSON.stringify(body));
  const sign = (raw: string) => crypto.createHmac("sha256", "CHASECK_TEST-unit").update(raw).digest("hex");

  it("rejects missing or wrong signatures", async () => {
    await order();
    const body = { event: "charge.success", tx_ref: db.st.txns[0].reference };
    expect((await post(body)).status).toBe(401);
    expect((await post(body, { "x-chapa-signature": "deadbeef" })).status).toBe(401);
    expect(db.st.txns[0].status).toBe("pending");
  });

  it("accepts a valid signature, re-verifies with Chapa and settles idempotently", async () => {
    await order();
    const ref = db.st.txns[0].reference;
    fetchMock.mockImplementation(async () => verifyBody("success", "CBEBirr", ref));
    const body = { event: "charge.success", tx_ref: ref, status: "success" };
    const sig = sign(JSON.stringify(body));
    expect((await post(body, { "x-chapa-signature": sig })).status).toBe(200);
    expect((await post(body, { "Chapa-Signature": sig })).status).toBe(200);
    expect(db.st.txns[0]).toMatchObject({ status: "settled", gateway: "CBE Birr" });
    expect(db.notify).toHaveBeenCalledTimes(1);
  });

  it("signature helper: header variants and webhook secret override", () => {
    process.env.CHAPA_WEBHOOK_SECRET = "whsec";
    const raw = '{"a":1}';
    const good = crypto.createHmac("sha256", "whsec").update(raw).digest("hex");
    const selfSig = crypto.createHmac("sha256", "whsec").update("whsec").digest("hex");
    expect(verifyWebhookSignature(raw, { "x-chapa-signature": good })).toBe(true);
    expect(verifyWebhookSignature(raw, { "chapa-signature": selfSig })).toBe(true);
    expect(verifyWebhookSignature(raw, { "x-chapa-signature": sign(raw) })).toBe(false);
    expect(verifyWebhookSignature(raw, {})).toBe(false);
  });
});

describe("misc", () => {
  it("GET /api/payments/status never leaks the key", async () => {
    const r = await request(app).get("/api/payments/status");
    expect(r.body).toMatchObject({ chapaConfigured: true });
    expect(JSON.stringify(r.body)).not.toContain("CHASECK");
    delete process.env.CHAPA_SECRET_KEY;
    expect((await request(app).get("/api/payments/status")).body.chapaConfigured).toBe(false);
  });
  it("sanitises Chapa fields", () => {
    expect(mapChapaMethod("Telebirr")).toBe("Telebirr");
    expect(mapChapaMethod("cbebirr")).toBe("CBE Birr");
    expect(mapChapaMethod("Visa card")).toBe("Card");
    expect(mapChapaMethod("amole")).toBe("Other");
    expect(cleanPhone("+251911223344")).toBe("0911223344");
    expect(cleanPhone("12345")).toBeUndefined();
    expect(cleanTitle("A very long festival title")).toHaveLength(16);
    expect(cleanDescription("Tickets: Timkat (VIP) & more!")).toMatch(/^[A-Za-z0-9_\-. ]+$/);
  });
});
