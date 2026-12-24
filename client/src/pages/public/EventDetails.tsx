import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Accessibility, ArrowRight, AudioLines, BadgeCheck, CalendarDays, ChevronRight, Clock, CreditCard, MapPin, Minus, Plus, QrCode, ShieldCheck, Sparkles } from "lucide-react";
import API, { errMsg } from "../../lib/api";
import { useAuth } from "../../lib/authContext";
import { Button } from "../../components/ui";
import { ErrorBox, type PublicEvent } from "../../components/public";
import { shortCat } from "../../components/public/helpers";
import { useApi } from "../../lib/useApi";
import { coverFor, formatETB } from "../../lib/format";
import NotFoundState from "../../components/public/NotFoundState";

interface Tier { id: string; name: string; description?: string | null; price: number; remaining: number }
interface Detail extends Omit<PublicEvent, "organizer"> {
  tiers: Tier[]; highlights: { title: string; text: string; icon: string }[];
  organizer: (PublicEvent["organizer"] & { eventsHosted: number; followerCount: number; isFollowing: boolean }) | null;
}
interface Quote { subtotal: number; fee: number; total: number }

const icons: Record<string, typeof Sparkles> = { audio: AudioLines, qr: QrCode, access: Accessibility, clock: Clock, shield: ShieldCheck, card: CreditCard };

const timeOf = (d: string | Date) => new Date(d).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

export default function EventDetails() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const { data: ev, loading, error, reload } = useApi<Detail>(`/public/events/${id}`, undefined, user?.id);
  const [chosenTier, setChosenTier] = useState("");
  const [wantedQty, setQty] = useState(2);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [followed, setFollowed] = useState<{ userId?: string; value: boolean } | null>(null);
  const [followMsg, setFollowMsg] = useState("");

  const tiers = ev?.tiers ?? [];
  const available = tiers.filter((t) => t.remaining > 0);
  const defaultTierId = (available[Math.floor((available.length - 1) / 2)] ?? tiers[0])?.id ?? "";
  const tierId = tiers.some((t) => t.id === chosenTier) ? chosenTier : defaultTierId;
  const tier = tiers.find((t) => t.id === tierId);
  const qty = tier && wantedQty > tier.remaining ? Math.max(1, Math.min(10, tier.remaining)) : wantedQty;
  const following = followed && followed.userId === user?.id ? followed.value : !!ev?.organizer?.isFollowing;
  useEffect(() => {
    if (!tierId) return;
    let alive = true;
    API.get(`/public/quote`, { params: { tierId, quantity: qty } }).then((r) => alive && setQuote(r.data)).catch(() => alive && setQuote(null));
    return () => { alive = false; };
  }, [tierId, qty]);

  if (loading) return <div className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6 md:px-8"><div className="h-[520px] animate-pulse rounded-3xl bg-gray-100" /></div>;
  if (error && /not found/i.test(error)) return <NotFoundState title="Event not found" />;
  if (error || !ev) return <div className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6 md:px-8"><ErrorBox msg={error ?? "Failed to load"} onRetry={reload} /></div>;

  const paras = ev.description.split(/\n\s*\n/);
  const max = Math.max(1, Math.min(10, tier?.remaining ?? 1));
  const checkoutUrl = `/checkout/${ev.id}?tier=${tierId}&qty=${qty}`;
  const org = ev.organizer;
  const range = `${new Date(ev.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })} · ${timeOf(ev.date)}${ev.endDate ? ` – ${timeOf(ev.endDate)}` : ""}`;

  const proceed = () => {
    if (!tier || tier.remaining < 1) return;
    if (!user) nav("/login", { state: { from: checkoutUrl } }); else nav(checkoutUrl);
  };
  const toggleFollow = async () => {
    if (!org) return;
    if (!user) { nav("/login", { state: { from: `/events/${ev.id}` } }); return; }
    try { const r = await API.post(`/public/organizers/${org.id}/follow`); setFollowed({ userId: user?.id, value: r.data.following }); setFollowMsg(""); }
    catch (e) { setFollowMsg(errMsg(e)); }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-16 pt-9 sm:px-6 md:px-8">
      <nav className="flex items-center gap-2 text-[15px] text-ink-soft">
        <Link to="/events" className="hover:text-ink">Explore Events</Link><ChevronRight size={14} /><span className="text-ink">{ev.title.split(":")[0]}</span>
      </nav>

      {/* Cover image */}
      <div className="mt-8 aspect-[1.78/1] w-full overflow-hidden rounded-[28px] bg-navy">
        <img src={coverFor(ev.id, ev.imageUrl, ev.category)} alt="" className="h-full w-full object-cover" />
      </div>

      <div className="mt-9 grid items-start gap-8 lg:grid-cols-[1fr_487px]">
        <div>
          <span className="inline-block rounded-full border border-line bg-white px-4 py-1.5 text-[13px] font-semibold text-ink">{shortCat(ev.category)}</span>
          <h1 className="mt-5 font-display text-[28px] font-bold leading-[1.08] tracking-tight text-ink sm:text-[38px] md:text-[44px]">{ev.title}</h1>
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px] text-ink-soft sm:text-[17px]">
            <span className="inline-flex items-center gap-2"><CalendarDays size={16} className="text-brand" />{range}</span>
            <span className="inline-flex items-center gap-2"><MapPin size={16} className="text-brand" />{ev.location}</span>
          </div>

          {org && (
            <div className="card mt-7 flex flex-wrap items-center gap-4 rounded-[18px] p-4">
              <Link to={`/organizers/${org.id}`} className="h-14 w-14 shrink-0 overflow-hidden rounded-full bg-brand-soft">
                {org.avatarUrl ? <img src={org.avatarUrl} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center font-display font-bold text-brand">{org.orgName[0]}</span>}
              </Link>
              <div className="min-w-0 flex-1">
                <Link to={`/organizers/${org.id}`} className="inline-flex items-center gap-1.5 font-display text-lg font-semibold text-ink">{org.orgName}{org.kycStatus === "verified" && <BadgeCheck size={16} className="text-brand" />}</Link>
                <div className="text-sm text-ink-soft">Curated by {org.name} · {org.eventsHosted} events hosted</div>
                {followMsg && <div className="text-xs text-bad">{followMsg}</div>}
              </div>
              <button onClick={toggleFollow} className={`rounded-lg border px-5 py-2.5 text-sm font-semibold ${following ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface-alt text-ink hover:bg-gray-100"}`}>{following ? "Following" : "Follow"}</button>
            </div>
          )}

          <h2 className="mt-10 font-display text-[22px] font-bold text-ink sm:text-[25px]">About This Event</h2>
          <div className="mt-4 space-y-4">
            {paras.map((p, i) => <p key={i} className={i === 0 ? "text-[16px] leading-relaxed text-ink-soft sm:text-[18px]" : "text-base leading-relaxed text-ink-soft"}>{p}</p>)}
          </div>

          <div className="card mt-10 rounded-[20px] p-5 sm:p-8">
            <h3 className="font-display text-[19px] font-semibold text-ink sm:text-[21px]">Event Highlights</h3>
            <div className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2">
              {ev.highlights.map((h) => { const I = icons[h.icon] ?? Sparkles; return (
                <div key={h.title} className="flex gap-3"><I size={16} className="mt-1 shrink-0 text-brand" /><div><div className="font-semibold text-ink">{h.title}</div><div className="text-sm text-ink-soft">{h.text}</div></div></div>
              ); })}
            </div>
          </div>
        </div>

        <aside className="card rounded-[24px] p-5 sm:p-7 lg:sticky lg:top-24">
          <div className="flex items-center justify-between border-b border-line pb-4">
            <h2 className="font-display text-[19px] font-semibold text-ink sm:text-[21px]">Select Tickets</h2>
            {ev.label && <span className="rounded-full bg-ok-soft px-3 py-1 text-xs font-semibold text-ok">{ev.label}</span>}
          </div>
          <div className="mt-5 space-y-3">
            {ev.tiers.length === 0 && <p className="text-sm text-ink-muted">Tickets are not on sale yet.</p>}
            {ev.tiers.map((t) => {
              const on = t.id === tierId, out = t.remaining < 1;
              return (
                <button key={t.id} disabled={out} onClick={() => setChosenTier(t.id)} className={`flex w-full items-center gap-3.5 rounded-2xl border p-4 text-left transition ${on ? "border-2 border-brand bg-[#fafaff]" : "border-line bg-white hover:bg-surface-alt"} ${out ? "opacity-50" : ""}`}>
                  <span className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border ${on ? "border-brand bg-brand" : "border-gray-400"}`}>{on && <i className="h-1.5 w-1.5 rounded-full bg-white" />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[16px] font-semibold text-ink">{t.name}</span>
                    <span className="block text-sm text-ink-soft">{t.description ? `${t.description} · ` : ""}{out ? "Sold out" : <span className={t.remaining <= 10 ? "font-medium text-[#b45309]" : ""}>{t.remaining} left</span>}</span>
                  </span>
                  <span className="font-display text-[17px] font-semibold text-ink">{formatETB(t.price)}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-line pt-5">
            <span className="font-semibold text-ink">Quantity</span>
            <span className="inline-flex items-center rounded-xl border border-line bg-surface-alt">
              <button aria-label="Decrease" disabled={qty <= 1} onClick={() => setQty(qty - 1)} className="grid h-10 w-11 place-items-center disabled:opacity-40"><Minus size={15} /></button>
              <span className="w-9 text-center font-semibold">{qty}</span>
              <button aria-label="Increase" disabled={qty >= max} onClick={() => setQty(qty + 1)} className="grid h-10 w-11 place-items-center disabled:opacity-40"><Plus size={15} /></button>
            </span>
          </div>

          <div className="mt-5 rounded-2xl border border-line bg-surface-alt p-4 text-sm text-ink-soft">
            <div className="flex justify-between"><span>Tickets subtotal</span><span>{formatETB(quote?.subtotal ?? (tier?.price ?? 0) * qty)}</span></div>
            <div className="mt-2 flex justify-between"><span>Platform &amp; QR fee</span><span>{formatETB(quote?.fee ?? 0)}</span></div>
            <div className="mt-3 flex justify-between border-t border-line pt-3 font-display text-lg font-semibold text-ink"><span>Total</span><span>{formatETB(quote?.total ?? (tier?.price ?? 0) * qty)}</span></div>
          </div>
          <Button full size="lg" className="mt-5" disabled={!tier || tier.remaining < 1} onClick={proceed}>Continue to Checkout <ArrowRight size={16} /></Button>
        </aside>
      </div>
    </div>
  );
}
