import { describe, it, expect, vi } from "vitest";
import jwt from "jsonwebtoken";
import { authMiddleware, adminMiddleware } from "../../src/components/auth";

const SECRET = process.env.JWT_SECRET || "mysecret_dev_only";
const mockRes = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe("authentication & roles component", () => {
  it("rejects requests without a token", () => {
    const res = mockRes(); const next = vi.fn();
    authMiddleware({ headers: {} } as any, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });
  it("accepts a valid token and attaches the user", () => {
    const token = jwt.sign({ userId: "u1", role: "user" }, SECRET);
    const req: any = { headers: { authorization: `Bearer ${token}` } };
    const next = vi.fn();
    authMiddleware(req, mockRes(), next);
    expect(next).toHaveBeenCalled();
    expect(req.user.userId).toBe("u1");
  });
  it("blocks non-admin users from admin routes", () => {
    const res = mockRes(); const next = vi.fn();
    adminMiddleware({ user: { role: "user" } } as any, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});
