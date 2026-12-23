import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  sendMail: vi.fn(), verify: vi.fn(),
  regFind: vi.fn(), notifFind: vi.fn(), notifCreate: vi.fn(),
}));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: m.sendMail, verify: m.verify }) } }));
vi.mock("@prisma/client", () => ({
  PrismaClient: class {
    registration = { findUnique: m.regFind };
    notification = { findFirst: m.notifFind, create: m.notifCreate };
    user = { findUnique: vi.fn() };
  },
}));

import {
  normalizeEthiopianPhone, sendSMS, ticketSmsText, getSmsProviderName, sendEmail, sendTicketEmail, isEmailConfigured, notifyTicketIssued,
} from "../../src/components/notifications";

const clearEnv = () => {
  for (const k of ["EMAIL_USER", "EMAIL_PASS", "SMTP_HOST", "AFROMESSAGE_TOKEN", "AFROMESSAGE_IDENTIFIER", "AFROMESSAGE_SENDER", "AT_API_KEY", "SMS_PROVIDER"]) delete process.env[k];
};
beforeEach(() => { vi.clearAllMocks(); clearEnv(); vi.unstubAllGlobals(); });

describe("normalizeEthiopianPhone", () => {
  it.each([
    ["0911223344", "+251911223344"], ["911223344", "+251911223344"], ["0711223344", "+251711223344"],
    ["+251911223344", "+251911223344"], ["251911223344", "+251911223344"], ["00251911223344", "+251911223344"],
    ["+251 91 122 3344", "+251911223344"], ["09-11-22-33-44", "+251911223344"],
  ])("accepts %s", (i, o) => expect(normalizeEthiopianPhone(i)).toBe(o));
  it.each(["", "12345", "0811223344", "+254711223344", "091122334", "09112233445", "abc", null, undefined])("rejects %s", (i) =>
    expect(normalizeEthiopianPhone(i as any)).toBeNull());
});

describe("SMS", () => {
  it("reports not configured", async () => {
    const r = await sendSMS("0911223344", "hi");
    expect(r.ok).toBe(false); expect(r.error).toMatch(/not configured/);
  });
  it("sends the AfroMessage request shape and parses success", async () => {
    process.env.AFROMESSAGE_TOKEN = "tok"; process.env.AFROMESSAGE_IDENTIFIER = "idf"; process.env.AFROMESSAGE_SENDER = "MELA";
    const f = vi.fn().mockResolvedValue({ ok: true, status: 200, text: async () => JSON.stringify({ acknowledge: "success", response: { message_id: "m1" } }) });
    vi.stubGlobal("fetch", f);
    expect(getSmsProviderName()).toBe("afromessage");
    const r = await sendSMS("0911223344", "hello");
    expect(r).toMatchObject({ ok: true, id: "m1", provider: "afromessage" });
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("https://api.afromessage.com/api/send");
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer tok");
    expect(JSON.parse(init.body)).toEqual({ to: "+251911223344", message: "hello", from: "idf", sender: "MELA" });
  });
  it("treats acknowledge=error with HTTP 200 as failure", async () => {
    process.env.AFROMESSAGE_TOKEN = "tok";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, text: async () => JSON.stringify({ acknowledge: "error", response: { errors: ["Invalid sender"] } }) }));
    const r = await sendSMS("0911223344", "x");
    expect(r.ok).toBe(false); expect(r.error).toMatch(/Invalid sender/);
  });
  it("rejects invalid numbers and network errors without throwing", async () => {
    process.env.AFROMESSAGE_TOKEN = "tok";
    expect((await sendSMS("123", "x")).error).toMatch(/Invalid/);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("boom")));
    expect((await sendSMS("0911223344", "x")).error).toMatch(/boom/);
  });
  it("ticket SMS is short and emoji free", () => {
    const t = ticketSmsText({ eventTitle: "Timkat Festival", quantity: 2, tierName: "General", ticketCode: "TKT-1234-ABC", link: "https://m.et/t/1" });
    expect(t.length).toBeLessThanOrEqual(160); expect(t).toContain("TKT-1234-ABC"); expect(t).toMatch(/^[\x20-\x7E]+$/);
  });
});

describe("e-mail", () => {
  it("returns not-configured result instead of throwing", async () => {
    expect(isEmailConfigured()).toBe(false);
    const r = await sendEmail("a@b.et", "s", "<p>x</p>");
    expect(r.ok).toBe(false); expect(r.error).toMatch(/not configured/);
  });
  it("ticket e-mail has QR cid attachment and ticket id", async () => {
    process.env.EMAIL_USER = "u@gmail.com"; process.env.EMAIL_PASS = "pw";
    m.sendMail.mockResolvedValue({ messageId: "id1" });
    const r = await sendTicketEmail("a@b.et", { name: "Abebe", eventTitle: "Timkat", eventDate: new Date("2027-01-19T06:00:00Z"), venue: "Jan Meda", city: "Addis Ababa", tierName: "VIP", quantity: 2, totalAmount: 2500, ticketCode: "TKT-8942-MRQ" });
    expect(r.ok).toBe(true);
    const mail = m.sendMail.mock.calls[0][0];
    expect(mail.html).toContain("TKT-8942-MRQ"); expect(mail.html).toContain("cid:ticket-qr"); expect(mail.html).toContain("ETB 2,500"); expect(mail.html).toContain("EAT");
    expect(mail.html).not.toMatch(new RegExp("Event" + "Flow", "i"));
    const att = mail.attachments[0];
    expect(att.cid).toBe("ticket-qr"); expect(att.content.subarray(1, 4).toString()).toBe("PNG");
  });
  it("surfaces transport errors", async () => {
    process.env.EMAIL_USER = "u@gmail.com"; process.env.EMAIL_PASS = "pw";
    m.sendMail.mockRejectedValue(new Error("Invalid login"));
    const r = await sendEmail("a@b.et", "s", "<p>x</p>");
    expect(r).toMatchObject({ ok: false, error: "Invalid login" });
  });
});

describe("notifyTicketIssued", () => {
  const reg = { id: "r1", userId: "u1", ticketCode: "TKT-1-AAA", quantity: 1, totalAmount: 500, ticketType: "General", attendeeEmail: null,
    event: { title: "Expo", date: new Date(), location: "Hall", city: "Addis Ababa" }, tier: { name: "General" }, user: { name: "A", email: "a@b.et", phone: "0911223344" } };
  it("is idempotent", async () => {
    m.regFind.mockResolvedValue(reg); m.notifFind.mockResolvedValue({ id: "n" });
    await notifyTicketIssued("r1");
    expect(m.notifCreate).not.toHaveBeenCalled(); expect(m.sendMail).not.toHaveBeenCalled();
  });
  it("creates in-app, e-mails and texts once", async () => {
    process.env.EMAIL_USER = "u@gmail.com"; process.env.EMAIL_PASS = "pw"; process.env.AFROMESSAGE_TOKEN = "t";
    m.regFind.mockResolvedValue(reg); m.notifFind.mockResolvedValue(null); m.sendMail.mockResolvedValue({});
    const f = vi.fn().mockResolvedValue({ ok: true, status: 200, text: async () => '{"acknowledge":"success","response":{}}' });
    vi.stubGlobal("fetch", f);
    await notifyTicketIssued("r1");
    expect(m.notifCreate).toHaveBeenCalledTimes(1); expect(m.sendMail).toHaveBeenCalledTimes(1); expect(f).toHaveBeenCalledTimes(1);
  });
  it("never throws", async () => {
    m.regFind.mockRejectedValue(new Error("db down"));
    await expect(notifyTicketIssued("r1")).resolves.toBeUndefined();
  });
});
