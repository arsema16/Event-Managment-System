import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Heart } from "lucide-react";
import API from "../../lib/api";
import { useAuth } from "../../lib/authContext";
import { coverFor, formatETB, formatEventDate } from "../../lib/format";
import { shortCat } from "./helpers";
import { WishContext, useWishlist } from "./wishlist";

export interface PublicEvent {
  id: string; title: string; description: string; date: string; endDate?: string | null; location: string; city: string;
  category: string; imageUrl?: string | null; price: number; capacity: number; remaining: number; soldPercent: number;
  doorsOpen?: string | null; gate?: string; label?: string | null;
  organizer: { id: string; name: string; orgName: string; kycStatus: string; avatarUrl?: string | null } | null;
}

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  // Saved ids belong to the user they were loaded for, so a logout empties the heart state.
  const [saved, setSaved] = useState<{ userId: string; ids: Set<string> } | null>(null);
  const ids = useMemo(() => (saved && saved.userId === user?.id ? saved.ids : new Set<string>()), [saved, user?.id]);

  useEffect(() => {
    if (!user) return;
    API.get("/wishlist")
      .then((r) => setSaved({ userId: user.id, ids: new Set((r.data as { id: string }[]).map((e) => e.id)) }))
      .catch(() => {});
  }, [user]);

  const setOne = useCallback((id: string, on: boolean) => {
    setSaved((prev) => {
      if (!user) return prev;
      const next = new Set(prev?.ids);
      if (on) next.add(id);
      else next.delete(id);
      return { userId: user.id, ids: next };
    });
  }, [user]);

  const toggle = useCallback(async (id: string) => {
    if (!user) { nav("/login", { state: { from: loc.pathname + loc.search } }); return; }
    const had = ids.has(id);
    setOne(id, !had);
    try {
      if (had) await API.delete(`/wishlist/${id}`);
      else await API.post(`/wishlist/${id}`);
    } catch { setOne(id, had); }
  }, [user, ids, nav, loc, setOne]);

  const value = useMemo(() => ({ has: (id: string) => ids.has(id), toggle }), [ids, toggle]);
  return <WishContext.Provider value={value}>{children}</WishContext.Provider>;
}

export function HeartButton({ eventId, className = "" }: { eventId: string; className?: string }) {
  const w = useWishlist();
  const on = w.has(eventId);
  return (
    <button aria-label={on ? "Remove from saved events" : "Save event"} onClick={(e) => { e.preventDefault(); e.stopPropagation(); w.toggle(eventId); }}
      className={`grid h-9 w-9 place-items-center rounded-full bg-white shadow-card transition hover:scale-105 ${className}`}>
      <Heart size={16} className={on ? "fill-bad text-bad" : "text-ink"} />
    </button>
  );
}

export function EventCard({ e, variant = "landing" }: { e: PublicEvent; variant?: "landing" | "discovery" }) {
  const org = e.organizer?.orgName || e.organizer?.name || "";
  return (
    <Link to={`/events/${e.id}`} className="card group flex flex-col overflow-hidden rounded-[20px] transition hover:shadow-pop">
      <div className="relative aspect-[3/2] overflow-hidden bg-navy">
        <img src={coverFor(e.id, e.imageUrl, e.category)} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        <span className="absolute left-3.5 top-3.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink">{variant === "discovery" ? shortCat(e.category) : shortCat(e.category)}</span>
        {variant === "landing" && <HeartButton eventId={e.id} className="absolute right-3.5 top-3.5" />}
      </div>
      <div className="flex flex-1 flex-col px-4 pb-4 pt-3 sm:px-5 sm:pb-5 sm:pt-4">
        <div className="font-mono text-[13px] font-medium text-brand">{formatEventDate(e.date)}</div>
        <h3 className="mt-2 font-display text-base sm:text-lg font-semibold leading-snug text-ink">{e.title}</h3>
        <p className="mt-1.5 line-clamp-2 text-sm text-ink-soft">{e.location}</p>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-2 border-t border-line pt-3.5 text-sm" style={{ marginTop: "auto" }}>
          <span className="text-ink-soft">{variant === "landing" ? `By ${org}` : org}</span>
          <span className="whitespace-nowrap text-right font-semibold text-ink">{variant === "landing" ? <>From {formatETB(e.price)}</> : formatETB(e.price)}</span>
        </div>
      </div>
    </Link>
  );
}

/** Card used on Categories + Organizer profile (ETB 1,200 mono price + Get Tickets/View Event link). */
export function MiniEventCard({ e, cta = "Get Tickets" }: { e: PublicEvent; cta?: string }) {
  const d = new Date(e.date);
  const when = `${d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "2-digit" })} · ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
  return (
    <Link to={`/events/${e.id}`} className="card group overflow-hidden rounded-[20px] transition hover:shadow-pop">
      <div className="aspect-[16/10] overflow-hidden bg-navy"><img src={coverFor(e.id, e.imageUrl, e.category)} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /></div>
      <div className="p-6">
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${e.category.startsWith("Tech") ? "bg-gray-100 text-ink-soft" : "bg-brand-soft text-[#2b1fa8]"}`}>{shortCat(e.category, true)}</span>
        <h3 className="mt-3 font-display text-xl font-semibold text-ink">{e.title}</h3>
        <p className="mt-1 text-sm text-ink-soft">{when} · {e.location.split(",")[0]}</p>
        <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
          <span className="font-mono text-sm font-medium text-ink">ETB {Math.round(e.price).toLocaleString("en-US")}</span>
          <span className="text-sm font-medium text-brand">{cta} →</span>
        </div>
      </div>
    </Link>
  );
}

export function ErrorBox({ msg, onRetry }: { msg: string; onRetry?: () => void }) {
  return (
    <div className="rounded-2xl border border-bad/20 bg-bad-soft p-6 text-center text-bad">
      {msg}{onRetry && <button onClick={onRetry} className="ml-3 font-semibold underline">Retry</button>}
    </div>
  );
}

export function CardSkeletons({ n = 4 }: { n?: number }) {
  return <>{Array.from({ length: n }).map((_, i) => <div key={i} className="card h-[280px] sm:h-[320px] md:h-[340px] animate-pulse bg-gray-100" />)}</>;
}

/** Centered auth card (Login / Register / Verify / Recover). */
export function AuthShell({ children, width = "max-w-[448px]" }: { children: ReactNode; width?: string }) {
  return (
    <div className="grid min-h-screen place-items-center bg-surface-alt px-4 py-10">
      <div className={`w-full ${width} rounded-[28px] border border-line bg-white p-8 shadow-card`}>{children}</div>
    </div>
  );
}

/** Rounded segmented strip used by Email Verification (states) and Password Recovery (steps); `active` reflects real state. */
export function StepStrip({ items, active, fill = false }: { items: string[]; active: number; fill?: boolean }) {
  return (
    <div className={`mt-6 flex rounded-2xl border border-line bg-gray-50 ${fill ? "p-1" : "justify-center gap-3 px-3 py-2"}`}>
      {items.map((l, i) => (
        <span key={l} className={`whitespace-nowrap rounded-lg py-1.5 text-center text-[13px] ${fill ? "flex-1 px-1" : "px-3"} font-semibold ${i === active ? "bg-brand text-white" : "text-ink-soft"}`}>{l}</span>
      ))}
    </div>
  );
}

export function BrandMark() {
  return (
    <div className="flex justify-center">
      <Link to="/" aria-label="MELA home" className="inline-flex items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-white">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 19V8l7 6 7-6v11" /></svg>
        </span>
        <span className="font-display text-xl font-bold text-ink">MELA</span>
      </Link>
    </div>
  );
}
