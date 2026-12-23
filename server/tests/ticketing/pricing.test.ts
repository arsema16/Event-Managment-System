import { describe, it, expect } from "vitest";
import { calculateTotal } from "../../src/components/ticketing/pricing";

describe("pricing component", () => {
  it("charges the base price for General Admission", () => {
    expect(calculateTotal(100, "General Admission", 1)).toBe(100);
  });
  it("applies the VIP multiplier (2.5x)", () => {
    expect(calculateTotal(100, "VIP", 2)).toBe(500);
  });
  it("applies the Early Bird discount (0.7x)", () => {
    expect(calculateTotal(100, "Early Bird", 1)).toBe(70);
  });
  it("falls back to base price for unknown ticket types", () => {
    expect(calculateTotal(80, "Unknown", 3)).toBe(240);
  });
});
