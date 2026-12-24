import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Building2, CreditCard, Lock, Smartphone, ShieldCheck } from "lucide-react";
import API, { errMsg } from "../../lib/api";
import { useAuth } from "../../lib/authContext";
import { Logo } from "../../components/ui";
import { ErrorBox } from "../../components/public";
import { useApi } from "../../lib/useApi";
import { coverFor, formatETB, formatEventDate } from "../../lib/format";

interface Tier { id: string; name: string; price: number; remaining: number }
interface Ev { id: string; title: string; date: string; location: string; imageUrl?: string | null; tiers: Tier[] }
interface Quote { subtotal: number; discount?: number; fee: number; total: number }

// Visual preference tabs only: the actual payment happens on Chapa's hosted page (Telebirr, CBE Birr, cards...).
const methods = [
  { id: "Card", label: "Card", icon: CreditCard },
  { id: "Apple Pay", label: "Apple Pay", icon: Smartphone },
  { id: "Instant Bank", label: "Instant Bank", icon: Building2 },
] as const;
type Method = (typeof methods)[number]["id"];

export default function Checkout() {
  const { eventId } = useParams();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const { data: ev, loading, error, reload } = useApi<Ev>(`/public/events/${eventId}`);
  const [first, ...rest] = (user?.name ?? "").split(" ");
  const [fnEdit, setFn] = useState<string | null>(null);
  const [lnEdit, setLn] = useState<string | null>(null);
  const [emailEdit, setEmail] = useState<string | null>(null);
  const fn = fnEdit ?? first ?? "";
  const ln = lnEdit ?? rest.join(" ");
  const email = emailEdit ?? user?.email ?? "";
  const [method, setMethod] = useState<Method>("Card");
  const [showPromo, setShowPromo] = useState(false); const [promo, setPromo] = useState(""); const [promoNote, setPromoNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [applied, setApplied] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");

  const qty = Math.max(1, Math.min(10, Number(sp.get("qty") ?? 1)));
  const tier = ev?.tiers.find((t) => t.id === sp.get("tier")) ?? ev?.tiers[0];

  useEffect(() => {
    if (!tier || !ev) return;
    let alive = true;
    const req = applied
      ? API.get("/public/promo/validate", { params: { code: applied, eventId: ev.id, tierId: tier.id, quantity: qty } })
      : API.get("/public/quote", { params: { tierId: tier.id, quantity: qty } });
    req.then((r) => alive && setQuote(r.data)).catch(() => alive && setQuote(null));
    return () => { alive = false; };
  }, [tier, ev, qty, applied]);

  const applyPromo = async () => {
    if (!promo.trim() || !tier || !ev) return;
    try {
      const r = await API.get("/public/promo/validate", { params: { code: promo.trim(), eventId: ev.id, tierId: tier.id, quantity: qty } });
      setApplied(r.data.code); setPromoNote({ ok: true, text: `${r.data.code} applied: -${formatETB(r.data.discount)}` });
    } catch (e) { setApplied(""); setPromoNote({ ok: false, text: errMsg(e, "Invalid promo code") }); }
  };

  if (loading) return <div className="mx-auto max-w-[960px] px-4 py-24 sm:px-6"><div className="h-80 animate-pulse rounded-3xl bg-gray-100" /></div>;
  if (error || !ev || !tier) return <div className="mx-auto max-w-[960px] px-4 py-24 sm:px-6"><ErrorBox msg={error ?? "This ticket is no longer available."} onRetry={reload} /><Link to="/events" className="mt-4 block text-center text-brand">Browse events</Link></div>;

  const subtotal = quote?.subtotal ?? tier.price * qty;
  const fee = quote?.fee ?? 0;
  const total = quote?.total ?? subtotal;

  const pay = async () => {
    setErr("");
    if (!fn.trim() || !email.trim()) return setErr("Please enter your name and email.");
    if (tier.remaining < qty) return setErr("Not enough tickets left in this tier.");
    setBusy(true);
    try {
      const { data } = await API.post(`/events/${ev.id}/register`, {
        tierId: tier.id, quantity: qty, gateway: method, attendeeName: `${fn} ${ln}`.trim(), attendeeEmail: email.trim(),
        promoCode: applied || undefined,
      });
      const code = data.registration.ticketCode, ref = data.transaction.reference;
      if (data.free || !data.checkoutUrl) nav(`/payment-confirmation/${code}?ref=${encodeURIComponent(ref)}`, { replace: true });
      else { window.location.href = data.checkoutUrl; return; } // Chapa's secure hosted checkout
    } catch (e) {
      setErr(errMsg(e, "We could not start your payment. Please try again."));
    }
    setBusy(false);
  };

  return (
    <div className="min-h-screen bg-surface-alt">
      <header className="border-b border-line bg-white">
        <div className="mx-auto grid h-auto min-h-[64px] max-w-[960px] grid-cols-3 items-center gap-2 px-4 py-2 sm:h-[64px] sm:py-0">
          <Link to={`/events/${ev.id}`} className="inline-flex items-center gap-1.5 text-[13px] text-ink-soft hover:text-ink sm:gap-2 sm:text-[15px]"><ArrowLeft size={16} /><span className="hidden sm:inline">Back to Event</span><span className="sm:hidden">Back</span></Link>
          <div className="flex justify-center"><Logo /></div>
          <span className="inline-flex items-center justify-end gap-1.5 text-xs font-semibold text-ok sm:text-sm"><Lock size={14} /><span className="hidden sm:inline">Secure Checkout</span><span className="sm:hidden">Secure</span></span>
        </div>
      </header>
      <main className="mx-auto max-w-[960px] px-4 pb-20 pt-8 sm:px-6 md:px-4 md:pt-12">
        <h1 className="font-display text-[24px] font-bold leading-none text-ink sm:text-[32px]">Complete Your Order</h1>
        <div className="mt-6 grid items-start gap-6 sm:mt-8 lg:grid-cols-[1fr_380px] lg:gap-8">
          <div>
            <section className="card rounded-[24px] p-4 sm:p-6">
              <h2 className="font-display text-[18px] font-semibold text-ink sm:text-[21px]">Attendee Information</h2>
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div><label className="label !text-[13px]">First name</label><input className="field !py-2.5" value={fn} onChange={(e) => setFn(e.target.value)} /></div>
                <div><label className="label !text-[13px]">Last name</label><input className="field !py-2.5" value={ln} onChange={(e) => setLn(e.target.value)} /></div>
              </div>
              <label className="label mt-4 !text-[13px]">Email address</label>
              <input type="email" className="field !py-2.5" value={email} onChange={(e) => setEmail(e.target.value)} />
              <p className="mt-2 text-sm text-ink-soft">Your digital QR tickets will be sent to this address immediately.</p>
            </section>

            <section className="card mt-6 rounded-[24px] p-4 sm:p-6">
              <h2 className="font-display text-[18px] font-semibold text-ink sm:text-[21px]">Payment Method</h2>
              <div className="mt-5 grid grid-cols-1 gap-2.5 xs:grid-cols-3 sm:grid-cols-3">
                {methods.map((m) => (
                  <button key={m.id} type="button" onClick={() => setMethod(m.id)} className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-[13px] font-medium sm:text-[14px] ${method === m.id ? "border-2 border-brand bg-[#fafaff] text-ink" : "border border-line bg-white text-ink hover:bg-surface-alt"}`}>
                    <m.icon size={15} className={method === m.id ? "text-brand" : "text-ink"} />{m.label}
                  </button>
                ))}
              </div>
              <p className="mt-6 flex items-start gap-3 rounded-xl bg-surface-alt p-4 text-sm text-ink-soft"><Lock size={16} className="mt-0.5 shrink-0 text-brand" />You&apos;ll be redirected to Chapa&apos;s secure page to pay with Telebirr, CBE Birr or card. Your card details never touch MELA.</p>
            </section>

            {err && <p role="alert" className="mt-5 rounded-xl bg-bad-soft px-4 py-3 text-sm text-bad">{err}</p>}
            <button onClick={pay} disabled={busy} className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3.5 text-[15px] font-semibold text-white transition hover:bg-brand-dark disabled:opacity-60">
              <Lock size={16} />{busy ? "Redirecting to Chapa…" : total <= 0 ? "Get Free Tickets" : `Pay ${formatETB(total)} & Issue Tickets`}
            </button>
          </div>

          <aside className="card rounded-[24px] p-4 sm:p-6 lg:sticky lg:top-6">
            <h2 className="border-b border-line pb-4 font-display text-[18px] font-semibold text-ink sm:text-[21px]">Order Summary</h2>
            <div className="mt-5 flex gap-4 border-b border-line pb-5">
              <img src={coverFor(ev.id, ev.imageUrl)} alt="" className="h-[56px] w-[70px] shrink-0 rounded-xl object-cover sm:h-[62px] sm:w-[78px]" />
              <div className="min-w-0"><div className="font-display text-[15px] font-semibold leading-snug text-ink sm:text-[17px]">{ev.title}</div>
                <div className="mt-1 text-sm text-ink-soft">{formatEventDate(ev.date).replace(/,\s*/, ", ")}</div><div className="text-sm text-ink-soft">{ev.location}</div></div>
            </div>
            <div className="mt-5 space-y-3 text-[14px] sm:text-[15px]">
              <div className="flex justify-between text-ink"><span>{qty} × {tier.name}</span><span>{formatETB(subtotal)}</span></div>
              {(quote?.discount ?? 0) > 0 && <div className="flex justify-between text-ok"><span>Promo {applied}</span><span>-{formatETB(quote!.discount)}</span></div>}
              <div className="flex justify-between text-sm text-ink-soft"><span>Service &amp; QR Delivery Fee</span><span>{formatETB(fee)}</span></div>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-line pt-4 font-display text-[20px] font-semibold text-ink sm:text-[24px]"><span>Total</span><span>{formatETB(total)}</span></div>
            <div className="mt-4">
              {!showPromo && !applied ? <button type="button" onClick={() => setShowPromo(true)} className="text-sm font-medium text-brand">Have a promo code?</button> : (
                <div className="flex gap-2">
                  <input className="field !py-2.5 uppercase" placeholder="Promo code" value={promo} onChange={(e) => setPromo(e.target.value)} onKeyDown={(e) => e.key === "Enter" && applyPromo()} />
                  <button type="button" onClick={applyPromo} className="rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:bg-surface-alt">Apply</button>
                </div>
              )}
              {promoNote && <p className={`mt-2 text-xs ${promoNote.ok ? "text-ok" : "text-bad"}`}>{promoNote.text}</p>}
            </div>
            <div className="mt-5 flex gap-3 rounded-2xl border border-line bg-surface-alt p-4 text-[13px] leading-snug text-ink-soft sm:text-[14px]"><ShieldCheck size={18} className="mt-0.5 shrink-0 text-brand" />100% Buyer Guarantee. Instant refund protection if the event is rescheduled or canceled.</div>
          </aside>
        </div>
      </main>
    </div>
  );
}
