import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

const db = vi.hoisted(() => ({
  regFind: vi.fn(), regUpdateMany: vi.fn(), regAgg: vi.fn(), eventFind: vi.fn(),
}));
vi.mock("@prisma/client", () => ({
  PrismaClient: class {
    registration = { findUnique: db.regFind, updateMany: db.regUpdateMany, aggregate: db.regAgg };
    event = { findUnique: db.eventFind };
  },
}));

import { app } from "../../src/app";

const SECRET = process.env.JWT_SECRET || "mysecret_dev_only";
const org = jwt.sign({ userId: "org1", role: "organizer" }, SECRET);
const attendee = jwt.sign({ userId: "u1", role: "attendee" }, SECRET);
const auth = (t = org) => ({ Authorization: `Bearer ${t}` });
const reg = (over: any = {}) => ({ id: "r1", ticketCode: "TKT-8942-MRQ", status: "confirmed", quantity: 2, ticketType: "General Admission", attendeeName: "Elena Rostova", eventId: "e1", checkedInAt: null, event: { id: "e1", title: "Midnight", organizerId: "org1", capacity: 500 }, user: { name: "x" }, ...over });

describe("POST /api/organizer/scan", () => {
  beforeEach(() => { vi.clearAllMocks(); db.regAgg.mockResolvedValue({ _sum: { quantity: 342 } }); db.eventFind.mockResolvedValue({ id: "e1", capacity: 500 }); });

  it("rejects non-organizers", async () => {
    expect((await request(app).post("/api/organizer/scan").send({ ticketCode: "x" })).status).toBe(401);
    expect((await request(app).post("/api/organizer/scan").set(auth(attendee)).send({ ticketCode: "x" })).status).toBe(403);
  });

  it("valid ticket is checked in and counters returned", async () => {
    db.regFind.mockResolvedValue(reg());
    db.regUpdateMany.mockResolvedValue({ count: 1 });
    const r = await request(app).post("/api/organizer/scan").set(auth()).send({ ticketCode: "TKT-8942-MRQ", eventId: "e1" });
    expect(r.body.result).toBe("valid");
    expect(r.body.attendeeName).toBe("Elena Rostova");
    expect(r.body.checkedIn).toBe(342);
    expect(r.body.capacity).toBe(500);
    expect(db.regUpdateMany.mock.calls[0][0].where).toEqual({ id: "r1", status: "confirmed" });
  });

  it("already checked-in ticket is a duplicate and is not updated", async () => {
    db.regFind.mockResolvedValue(reg({ status: "checked-in", checkedInAt: new Date() }));
    const r = await request(app).post("/api/organizer/scan").set(auth()).send({ ticketCode: "TKT-8942-MRQ" });
    expect(r.body.result).toBe("duplicate");
    expect(db.regUpdateMany).not.toHaveBeenCalled();
  });

  it("lost race (updateMany count 0) is reported as duplicate", async () => {
    db.regFind.mockResolvedValue(reg());
    db.regUpdateMany.mockResolvedValue({ count: 0 });
    const r = await request(app).post("/api/organizer/scan").set(auth()).send({ ticketCode: "TKT-8942-MRQ" });
    expect(r.body.result).toBe("duplicate");
  });

  it("unknown code, other organizer's ticket and wrong event are invalid", async () => {
    db.regFind.mockResolvedValue(null);
    expect((await request(app).post("/api/organizer/scan").set(auth()).send({ ticketCode: "NOPE" })).body.result).toBe("invalid");
    db.regFind.mockResolvedValue(reg({ event: { id: "e1", title: "T", organizerId: "someone-else", capacity: 1 } }));
    expect((await request(app).post("/api/organizer/scan").set(auth()).send({ ticketCode: "TKT-8942-MRQ" })).body.result).toBe("invalid");
    db.regFind.mockResolvedValue(reg());
    const wrong = await request(app).post("/api/organizer/scan").set(auth()).send({ ticketCode: "TKT-8942-MRQ", eventId: "e2" });
    expect(wrong.body.result).toBe("invalid");
    expect(db.regUpdateMany).not.toHaveBeenCalled();
  });

  it("extracts the ticket code from a URL payload", async () => {
    db.regFind.mockResolvedValue(null);
    await request(app).post("/api/organizer/scan").set(auth()).send({ ticketCode: "https://mela.et/tickets/TKT-1-ABC" });
    expect(db.regFind.mock.calls[0][0].where.ticketCode).toBe("TKT-1-ABC");
  });
});
