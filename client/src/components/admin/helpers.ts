import { useState } from "react";
import { formatETB } from "../../lib/format";

/** "42.6M ETB" for millions, otherwise full "1,200 ETB". */
export const compactETB = (n: number) => {
  const v = Math.abs(n);
  if (v >= 1_000_000) return `${(Math.round((n / 1_000_000) * 100) / 100).toString().replace(/(\.\d)0$/, "$1")}M ETB`;
  return formatETB(n);
};
export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
export const statusLabel = (s: string) => ({ approved: "Approved", pending: "Pending Review", flagged: "Flagged", suspended: "Suspended", draft: "Draft", rejected: "Rejected", changes_requested: "Changes Requested" } as Record<string, string>)[s] ?? s;

export function useToast() {
  const [msg, setMsg] = useState("");
  const show = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 3000); };
  return { msg, show };
}
