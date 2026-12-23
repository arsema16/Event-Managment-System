import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

const db = vi.hoisted(() => ({
  eventFind: vi.fn(), eventUpdate: vi.fn(),
  tierFind: vi.fn(), tierUpdate: vi.fn(), tierDelete: vi.fn(),
}));
vi.mock("@prisma/client", () => ({
  PrismaClient: class {
    event = { findUnique: db.eventFind, update: db.eventUpdate };
    ticketTier = { findUnique: db.tierFind, update: db.tierUpdate, delete: db.tierDelete };
  },
}));

import { app } from "../../src/app";

const SECRET = process.env.JWT_SECRET || "mysecret_dev_only";
const org = jwt.sign({ userId: "org1", role: "organizer" }, SECRET);
const auth = () => ({ Authorization: `Bearer ${org}` });

describe("tier capacity rules", () => {
  beforeEach(() => vi.clearAllMocks());
  const tier = { id: "t1", eventId: "e1", name: "GA", price: 1800, capacity: 300, sold: 292, active: true, event: { organizerId: "org1" } };

  it("cannot lower capacity below tickets sold", async () => {
    db.tierFind.mockResolvedValue(tier);
    const r = await request(app).put("/api/organizer/tiers/t1").set(auth()).send({ capacity: 100 });
    expect(r.status).toBe(400);
    expect(db.tierUpdate).not.toHaveBeenCalled();
  });

  it("cannot delete a tier that has sales", async () => {
    db.tierFind.mockResolvedValue(tier);
    expect((await request(app).delete("/api/organizer/tiers/t1").set(auth())).status).toBe(400);
    expect(db.tierDelete).not.toHaveBeenCalled();
  });

  it("forbids touching another organizer's tier", async () => {
    db.tierFind.mockResolvedValue({ ...tier, event: { organizerId: "other" } });
    expect((await request(app).patch("/api/organizer/tiers/t1/pause").set(auth()).send({ active: false })).status).toBe(403);
  });

  it("pauses an owned tier and re-syncs event price/capacity", async () => {
    db.tierFind.mockResolvedValue(tier);
    db.tierUpdate.mockResolvedValue({ ...tier, active: false });
    db.eventFind.mockResolvedValue({ id: "e1", capacity: 500, tiers: [{ ...tier, active: false }, { price: 3500, capacity: 50, active: true }] });
    const r = await request(app).patch("/api/organizer/tiers/t1/pause").set(auth()).send({ active: false });
    expect(r.status).toBe(200);
    expect(db.eventUpdate.mock.calls[0][0].data).toEqual({ price: 3500, capacity: 500 });
  });
});
