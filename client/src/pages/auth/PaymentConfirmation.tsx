import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2, QrCode, XCircle, Clock } from "lucide-react";
import { Logo } from "../../components/ui";
import { ErrorBox } from "../../components/public";
import API, { errMsg } from "../../lib/api";
import { bookingRef, formatETB } from "../../lib/format";

interface Reg { ticketCode: string; quantity: number; ticketType: string; totalAmount: number; eventId: string; event: { title: string }; transactions?: { reference: string }[] }

function Header({ ok, failed }: { ok: boolean; failed: boolean }) {
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex h-auto min-h-[64px] max-w-[832px] flex-wrap items-center justify-between gap-2 px-4 py-2 sm:h-[64px] sm:flex-nowrap sm:py-0">
        <Logo />
        <div className="flex flex-wrap gap-2 text-[13px] font-semibold">
          <span className={`rounded-full px-3 py-1.5 sm:px-3.5 ${ok ? "bg-ok-soft text-ok" : "border border-line text-ink-soft"}`}>Success State</span>
          <span className={`rounded-full px-3 py-1.5 sm:px-3.5 ${failed ? "bg-bad-soft text-bad" : "border border-line text-ink-soft"}`}>Failed State</span>
        </div>
      </div>
    </header>
  );
}

type Phase = "verifying" | "success" | "failed" | "pending" | "error";
const MAX_POLLS = 6;

type Check = { phase: Phase; msg: string; reg?: Reg };

/** Looks up the order and asks the server whether its payment went through. */
async function checkPayment(ticketCode: string | undefined, queryRef: string | null): Promise<Check> {
  try {
    const t = (await API.get<Reg>(`/events/ticket/${ticketCode}`)).data;
    const ref = queryRef || t.transactions?.[0]?.reference;
    if (!ref) return { phase: "failed", msg: "We could not find a payment for this order.", reg: t };
    const { data } = await API.get<{ state: "success" | "failed" | "pending" }>(`/payments/verify/${encodeURIComponent(ref)}`);
    if (data.state === "success") return { phase: "success", msg: "", reg: (await API.get<Reg>(`/events/ticket/${ticketCode}`)).data };
    return { phase: data.state, msg: "", reg: t };
  } catch (e) {
    return { phase: "error", msg: errMsg(e, "We could not check your payment.") };
  }
}

export default function PaymentConfirmation() {
  const { ticketCode } = useParams();
  const [sp] = useSearchParams();
  const [phase, setPhase] = useState<Phase>("verifying");
  const [reg, setReg] = useState<Reg | null>(null);
  const [msg, setMsg] = useState("");
  const [round, setRound] = useState(0);

  const [manual, setManual] = useState(0);

  useEffect(() => {
    let alive = true;
    checkPayment(ticketCode, sp.get("ref"))
      .then((r) => { if (alive) { if (r.reg) setReg(r.reg); setPhase(r.phase); setMsg(r.msg); } });
    return () => { alive = false; };
  }, [ticketCode, sp, round, manual]);

  const recheck = () => { setPhase("verifying"); setMsg(""); setRound(0); setManual((m) => m + 1); };

  // while the payment is pending, check again every few seconds
  useEffect(() => {
    if (phase !== "pending" || round >= MAX_POLLS) return;
    const t = setTimeout(() => { setPhase("verifying"); setMsg(""); setRound((r) => r + 1); }, 4000);
    return () => clearTimeout(t);
  }, [phase, round]);

  const shell = (children: React.ReactNode, ok = false, failed = false) => (
    <div className="min-h-screen bg-surface-alt"><Header ok={ok} failed={failed} />
      <div className="grid min-h-[calc(100vh-65px)] place-items-center px-4 py-6">
        <main className="w-full max-w-[512px]">{children}</main>
      </div>
    </div>
  );
  const card = "rounded-[28px] border border-line bg-white p-6 text-center shadow-card sm:p-8";

  if (phase === "verifying") return shell(
    <div className={card}><Loader2 className="mx-auto animate-spin text-brand" size={40} />
      <h1 className="mt-6 font-display text-[22px] font-bold text-ink sm:text-[26px]">Confirming your payment…</h1>
      <p className="mt-2 text-[14px] text-ink-soft sm:text-[15px]">Please wait while we check with Chapa. Do not close this page.</p></div>);

  if (phase === "error") return shell(<><ErrorBox msg={msg} onRetry={recheck} /><Link to="/attendee/history" className="mt-4 block text-center text-brand">View booking history</Link></>);

  if (phase === "failed") return shell(
    <div className={card}>
      <span className="mx-auto grid h-[56px] w-[56px] place-items-center rounded-full bg-bad-soft text-bad"><XCircle size={30} /></span>
      <h1 className="mt-6 font-display text-[26px] font-bold leading-tight text-ink sm:text-[31px]">Payment Failed</h1>
      <p className="mt-2 text-[14px] text-ink-soft sm:text-[15px]">{msg || "Your payment was cancelled or could not be completed. You have not been charged and your seats were released."}</p>
      <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link to={reg?.eventId ? `/events/${reg.eventId}` : "/events"} className="rounded-xl bg-brand py-3.5 font-semibold text-white hover:bg-brand-dark">Try Again</Link>
        <Link to="/contact" className="rounded-xl border border-line bg-white py-3.5 font-semibold text-ink">Contact Support</Link>
      </div>
    </div>, false, true);

  if (phase === "pending") return shell(
    <div className={card}>
      <span className="mx-auto grid h-[56px] w-[56px] place-items-center rounded-full bg-warn-soft text-warn"><Clock size={30} /></span>
      <h1 className="mt-6 font-display text-[24px] font-bold leading-tight text-ink sm:text-[28px]">Payment Pending</h1>
      <p className="mt-2 text-[14px] text-ink-soft sm:text-[15px]">Chapa has not confirmed your payment yet. This can take a minute{round < MAX_POLLS ? " - we are still checking automatically" : ""}.</p>
      <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button onClick={recheck} className="rounded-xl bg-brand py-3.5 font-semibold text-white hover:bg-brand-dark">Check again</button>
        <Link to="/attendee/history" className="rounded-xl border border-line bg-white py-3.5 font-semibold text-ink">Booking History</Link>
      </div>
    </div>);

  return shell(reg && (
    <div className="rounded-[28px] border border-line bg-white p-6 shadow-card sm:p-8">
      <span className="mx-auto grid h-[56px] w-[56px] place-items-center rounded-full bg-ok-soft text-ok"><CheckCircle2 size={32} /></span>
      <h1 className="mt-7 text-center font-display text-[26px] font-bold leading-tight text-ink sm:text-[31px]">Booking Confirmed</h1>
      <p className="mt-2 text-center text-[14px] text-ink-soft sm:text-[15px]">Your payment succeeded and your digital QR tickets are ready.</p>
      <div className="mt-6 rounded-2xl border border-line bg-surface-alt p-4 text-[14px]">
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-1"><span className="text-ink-soft">Booking Reference</span><span className="font-mono text-sm text-ink">{bookingRef(reg.ticketCode)}</span></div>
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-1"><span className="text-ink-soft">Event</span><span className="text-right text-ink">{reg.event.title.split(":")[0]}</span></div>
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-1"><span className="text-ink-soft">Tickets</span><span className="text-ink">{reg.quantity} × {reg.ticketType}</span></div>
        <div className="mt-2 flex flex-wrap justify-between gap-x-4 border-t border-line pt-3 font-display text-[18px] font-semibold text-ink"><span>Amount Paid</span><span>{formatETB(reg.totalAmount)}</span></div>
      </div>
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link to={`/tickets/${reg.ticketCode}`} className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand py-3 text-[15px] font-semibold text-white hover:bg-brand-dark"><QrCode size={16} />View Digital QR Ticket</Link>
        <Link to="/attendee/tickets" className="inline-flex items-center justify-center rounded-xl border border-line bg-white py-3 text-[15px] font-semibold text-ink">My Tickets</Link>
      </div>
    </div>
  ), true);
}
