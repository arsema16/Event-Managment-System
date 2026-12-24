import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router-dom";

export function Logo({ to = "/", suffix, light = false, size = 36 }: { to?: string; suffix?: string; light?: boolean; size?: number }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5">
      <span className="grid place-items-center rounded-xl bg-brand text-white" style={{ width: size, height: size }}>
        <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 19V8l7 6 7-6v11" /></svg>
      </span>
      <span className={`font-display text-xl font-bold ${light ? "text-white" : "text-ink"}`}>MELA{suffix ? <span className="ml-1.5 font-semibold">{suffix}</span> : null}</span>
    </Link>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" | "soft"; full?: boolean; size?: "sm" | "md" | "lg" };
export function Button({ variant = "primary", full, size = "md", className = "", ...p }: BtnProps) {
  const v = {
    primary: "bg-brand text-white hover:bg-brand-dark",
    ghost: "bg-white text-ink border border-line hover:bg-surface-alt",
    soft: "bg-brand-soft text-brand hover:bg-brand/15",
    danger: "bg-bad text-white hover:opacity-90",
  }[variant];
  const s = { sm: "px-3.5 py-2 text-sm", md: "px-5 py-3 text-[15px]", lg: "px-6 py-3.5 text-base" }[size];
  return <button {...p} className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed ${v} ${s} ${full ? "w-full" : ""} ${className}`} />;
}

export type Tone = "ok" | "warn" | "bad" | "brand" | "neutral";
export function Badge({ tone = "neutral", children, className = "" }: { tone?: Tone; children: ReactNode; className?: string }) {
  const t = { ok: "bg-ok-soft text-ok", warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad", brand: "bg-brand-soft text-brand-dark", neutral: "bg-gray-100 text-ink-soft" }[tone];
  return <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${t} ${className}`}>{children}</span>;
}

export function Stat({ label, value, hint, hintTone }: { label: string; value: ReactNode; hint?: ReactNode; hintTone?: "ok" | "warn" | "muted" }) {
  const c = hintTone === "ok" ? "text-ok" : hintTone === "warn" ? "text-warn" : "text-ink-muted";
  return (
    <div className="card p-4 sm:p-6">
      <div className="text-sm text-ink-soft">{label}</div>
      <div className="mt-2 font-display text-2xl sm:text-3xl font-bold text-ink">{value}</div>
      {hint && <div className={`mt-1 text-sm ${c}`}>{hint}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-bold text-ink">{title}</h1>
        {subtitle && <p className="mt-2 text-ink-soft">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </div>
  );
}

export function Pills<T extends string>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.id} onClick={() => onChange(o.id)} className={`rounded-full border px-4 py-2 text-sm font-medium transition ${value === o.id ? "border-brand bg-brand text-white" : "border-line bg-white text-ink-soft hover:bg-surface-alt"}`}>{o.label}</button>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center text-ink-muted">{children}</div>;
}
