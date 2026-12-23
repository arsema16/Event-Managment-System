// Contract/integration test: HTTP layer + auth middleware + check-in controller.
// Prisma is mocked so no database is needed.
import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

const db = vi.hoisted(() => ({
  findUnique: vi.fn(),
  update: vi.fn(),
}));
vi.mock("@prisma/client", () => ({
  PrismaClient: class {
    registration = { findUnique: db.findUnique, update: db.update };
  },
}));

import { app } from "../../src/app";

const SECRET = process.env.JWT_SECRET || "mysecret_dev_only";
const adminToken = jwt.sign({ userId: "a1", role: "admin" }, SECRET);
const userToken = jwt.sign({ userId: "u1", role: "user" }, SECRET);
const reg = { ticketCode: "abc", status: "confirmed", event: { title: "Expo" }, user: { name: "Sara" } };

describe("POST /api/admin/checkin contract", () => {
  beforeEach(() => vi.clearAllMocks());

  it("401 without a token", async () => {
    const r = await request(app).post("/api/admin/checkin").send({ ticketCode: "abc" });
    expect(r.status).toBe(401);
  });
  it("403 for a normal user", async () => {
    const r = await request(app).post("/api/admin/checkin").set("Authorization", `Bearer ${userToken}`).send({ ticketCode: "abc" });
    expect(r.status).toBe(403);
  });
  it("400 when ticketCode is missing", async () => {
    const r = await request(app).post("/api/admin/checkin").set("Authorization", `Bearer ${adminToken}`).send({});
    expect(r.status).toBe(400);
  });
  it("404 for an unknown ticket", async () => {
    db.findUnique.mockResolvedValue(null);
    const r = await request(app).post("/api/admin/checkin").set("Authorization", `Bearer ${adminToken}`).send({ ticketCode: "nope" });
    expect(r.status).toBe(404);
  });
  it("checks a valid ticket in, then rejects a second scan", async () => {
    db.findUnique.mockResolvedValueOnce(reg);
    db.update.mockResolvedValue({ ...reg, status: "checked-in" });
    const ok = await request(app).post("/api/admin/checkin").set("Authorization", `Bearer ${adminToken}`).send({ ticketCode: "abc" });
    expect(ok.status).toBe(200);
    expect(ok.body.registration.status).toBe("checked-in");

    db.findUnique.mockResolvedValueOnce({ ...reg, status: "checked-in" });
    const dup = await request(app).post("/api/admin/checkin").set("Authorization", `Bearer ${adminToken}`).send({ ticketCode: "abc" });
    expect(dup.status).toBe(400);
    expect(dup.body.error).toBe("Already checked in");
  });
});
