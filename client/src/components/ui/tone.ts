import type { Tone } from "./index";

/** Map any status string used by the API to a badge tone. */
export const toneFor = (s: string): Tone => {
  const k = s.toLowerCase();
  if (["verified", "approved", "settled", "active", "on sale", "checked in", "checked-in", "confirmed", "published"].includes(k)) return "ok";
  if (["pending", "pending review", "pending kyc", "draft", "changes_requested"].includes(k)) return "warn";
  if (["flagged", "suspended", "rejected", "failed", "duplicate", "cancelled"].includes(k)) return "bad";
  return "neutral";
};
