import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";

export interface OrgEvent {
  id: string; title: string; date: string; location: string; city: string; imageUrl: string | null;
  status: string; adminNote: string | null; capacity: number; gate: string; price: number; tiersCount: number; sold: number; revenue: number;
}

export function EventSelect({ events, value, onChange, className = "" }: { events: OrgEvent[]; value?: string; onChange: (id: string) => void; className?: string }) {
  return (
    <select aria-label="Select event" value={value || ""} onChange={(e) => onChange(e.target.value)} className={`field !w-auto min-w-[260px] ${className}`}>
      {events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
    </select>
  );
}

export const Spinner = () => <div className="flex items-center justify-center gap-2 py-16 text-ink-muted"><Loader2 className="animate-spin" size={18} />Loading…</div>;

export function ErrorBox({ children, onRetry }: { children: ReactNode; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-2xl border border-bad/20 bg-bad-soft p-4 text-sm text-bad">
      {children}{onRetry && <button onClick={onRetry} className="ml-3 font-semibold underline">Retry</button>}
    </div>
  );
}

export function Toast({ tone, children }: { tone: "ok" | "bad" | "info"; children: ReactNode }) {
  const c = tone === "ok" ? "border-ok/20 bg-ok-soft text-ok" : tone === "bad" ? "border-bad/20 bg-bad-soft text-bad" : "border-brand/20 bg-brand-soft text-brand-dark";
  return <div role="status" className={`mb-6 rounded-2xl border px-4 py-3 text-sm font-medium ${c}`}>{children}</div>;
}
