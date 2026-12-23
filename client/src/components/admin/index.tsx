import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";

export const TBL = "w-full [&_td]:whitespace-nowrap [&_td:not(:first-child):not(:last-child)]:px-3 [&_th:not(:first-child):not(:last-child)]:px-3";
export const WRAP = "!whitespace-normal";

/** Outline pill used top-right of headers ("Public Site", "Live Catalog"). */
export function HeaderLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to} className="rounded-xl border border-line bg-white px-4 py-2.5 text-[15px] font-medium text-ink shadow-card hover:bg-surface-alt">{children}</Link>;
}
export function StatusPill({ tone, dot, children }: { tone: "ok" | "warn"; dot?: boolean; children: ReactNode }) {
  const c = tone === "ok" ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn";
  return <span className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${c}`}>{dot && <span className="h-2 w-2 rounded-full bg-current" />}{children}</span>;
}

export function Kpi({ label, value, hint, valueClass = "text-ink", hintClass = "text-ink-soft" }: { label: string; value: ReactNode; hint?: ReactNode; valueClass?: string; hintClass?: string }) {
  return (
    <div className="card p-5">
      <div className="text-[15px] text-ink-soft">{label}</div>
      <div className={`mt-2 whitespace-nowrap font-display text-[34px] font-bold leading-tight ${valueClass}`}>{value}</div>
      {hint !== undefined && <div className={`mt-1 text-[15px] ${hintClass}`}>{hint}</div>}
    </div>
  );
}

/** Small white outline action button used in table rows. */
export function RowBtn({ variant = "ghost", className = "", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "ghost" | "primary" | "danger" }) {
  const v = variant === "primary" ? "bg-brand text-white border-brand hover:bg-brand-dark" : variant === "danger" ? "bg-bad text-white border-bad hover:opacity-90" : "bg-white text-ink border-line hover:bg-surface-alt";
  return <button {...p} className={`whitespace-nowrap rounded-lg border px-3.5 py-1.5 text-sm font-semibold transition disabled:opacity-50 ${v} ${className}`} />;
}

export function FilterChips<T extends string>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-2">
      {options.map((o) => (
        <button key={o.id} onClick={() => onChange(o.id)} className={`rounded-lg border px-3.5 py-1.5 text-sm font-semibold transition ${value === o.id ? "border-brand-soft bg-brand-soft text-[#1E1B9E]" : "border-line bg-white text-ink-soft hover:bg-surface-alt"}`}>{o.label}</button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, className = "" }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="field pl-11" />
    </div>
  );
}

export function LoadState({ loading, error, onRetry, hasData }: { loading: boolean; error: string; onRetry: () => void; hasData: boolean }) {
  if (hasData && !error) return null;
  if (error) return <div className="card p-8 text-center text-bad">{error} <button onClick={onRetry} className="ml-2 font-semibold underline">Retry</button></div>;
  return loading ? <div className="card p-8 text-center text-ink-muted">Loading…</div> : null;
}

export function Toast({ msg }: { msg: string }) {
  return msg ? <div className="fixed bottom-6 right-6 z-50 rounded-xl bg-navy px-5 py-3 text-sm font-medium text-white shadow-pop">{msg}</div> : null;
}

/** Modal with a note textarea (request changes / suspend / permit). */
export function NoteDialog({ title, label, confirm, danger, required = true, onCancel, onSubmit }: {
  title: string; label: string; confirm: string; danger?: boolean; required?: boolean; onCancel: () => void; onSubmit: (note: string) => Promise<void> | void;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onCancel}>
      <div className="card w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-display text-xl font-bold">{title}</h3>
        <label className="label mt-4">{label}</label>
        <textarea className="field min-h-[110px]" value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
        <div className="mt-5 flex justify-end gap-2">
          <RowBtn onClick={onCancel}>Cancel</RowBtn>
          <RowBtn variant={danger ? "danger" : "primary"} disabled={busy || (required && !note.trim())} onClick={async () => { setBusy(true); try { await onSubmit(note.trim()); } finally { setBusy(false); } }}>{confirm}</RowBtn>
        </div>
      </div>
    </div>
  );
}
