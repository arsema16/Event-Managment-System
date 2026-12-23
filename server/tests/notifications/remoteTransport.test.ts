import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@prisma/client", () => ({
  PrismaClient: class { user = { findUnique: vi.fn().mockResolvedValue({ name: "Abel" }) }; },
}));

import { notifyUser, notifyMany, notifyTicketIssued, sendEmail, sendSMS, refreshNotificationStatus, isEmailConfigured, getSmsProviderName } from "../../src/components/notifications";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

beforeEach(() => {
  process.env.NOTIFICATIONS_URL = "http://notifications:4000/";
  process.env.INTERNAL_API_KEY = "secret";
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { delete process.env.NOTIFICATIONS_URL; delete process.env.INTERNAL_API_KEY; vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("remote transport", () => {
  it("forwards sendEmail with the internal key and returns the service result", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ ok: true, provider: "gmail", id: "m1" }));
    vi.stubGlobal("fetch", fetchMock);
    const r = await sendEmail("a@b.co", "Hi", "<p>x</p>");
    expect(r).toEqual({ ok: true, provider: "gmail", id: "m1" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://notifications:4000/internal/email");
    expect(init.headers["x-internal-key"]).toBe("secret");
    expect(JSON.parse(init.body)).toEqual({ to: "a@b.co", subject: "Hi", html: "<p>x</p>" });
  });

  it("forwards sendSMS, notifyMany and notifyTicketIssued", async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(json({ ok: true, provider: "afromessage" })));
    vi.stubGlobal("fetch", fetchMock);
    await sendSMS("0911223344", "hello");
    await notifyMany([{ userId: "u1", title: "T", message: "M" }]);
    await notifyTicketIssued("reg1");
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      "http://notifications:4000/internal/sms", "http://notifications:4000/internal/notify-many", "http://notifications:4000/internal/ticket-issued",
    ]);
  });

  it("renders a function e-mail body locally before sending", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ inApp: true }));
    vi.stubGlobal("fetch", fetchMock);
    await notifyUser("u1", { title: "T", message: "M", email: { subject: "S", html: (n) => `<p>Hi ${n}</p>` } });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).email).toEqual({ subject: "S", html: "<p>Hi Abel</p>" });
  });

  it("never throws and returns the usual failure shapes when the service fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("connect ECONNREFUSED")));
    expect(await notifyUser("u1", { title: "T", message: "M" })).toEqual({ inApp: false });
    expect(await sendEmail("a@b.co", "S", "h")).toMatchObject({ ok: false, provider: "none" });
    expect(await sendSMS("0911223344", "x")).toMatchObject({ ok: false, provider: "none" });
    await expect(notifyMany([{ userId: "u", title: "t", message: "m" }])).resolves.toBeUndefined();
    await expect(notifyTicketIssued("r")).resolves.toBeUndefined();
  });

  it("treats a timeout or a non-2xx answer as a failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("timed out", "TimeoutError")));
    expect((await sendEmail("a@b.co", "S", "h")).ok).toBe(false);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ error: "nope" }, 401)));
    expect((await sendSMS("0911223344", "x")).error).toMatch(/401/);
  });

  it("reads email/sms status from the service /health", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ ok: true, email: { configured: true, provider: "gmail" }, sms: { configured: true, provider: "afromessage" } })));
    await refreshNotificationStatus();
    expect(isEmailConfigured()).toBe(true);
    expect(getSmsProviderName()).toBe("afromessage");
  });
});
