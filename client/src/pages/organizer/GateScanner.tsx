import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, BadgeCheck, ScanLine, XOctagon, AlertTriangle } from "lucide-react";
import { Html5Qrcode } from "html5-qrcode";
import API, { apiError } from "../../lib/api";
import { Badge, Button } from "../../components/ui";
import { useOrgEvents, useSelectedEvent } from "../../components/organizer/helpers";

interface ScanResult { result: "valid" | "duplicate" | "invalid"; message: string; ticketCode: string; attendeeName?: string; tierName?: string; quantity?: number; checkedIn: number; capacity: number; checkedAt?: string | null }
interface LogItem { result: string; ticketCode: string; attendeeName: string; tierName: string; at: string; note: string | null }

const time = (d: string) => new Date(d).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

export default function GateScanner() {
  const { events, loading } = useOrgEvents();
  const [event, select] = useSelectedEvent(events);
  const eventId = event?.id;
  const [cam, setCam] = useState<"starting" | "on" | "off">("starting");
  const [camErr, setCamErr] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<ScanResult | null>(null);
  const [apiErr, setApiErr] = useState("");
  const [log, setLog] = useState<LogItem[]>([]);
  const [count, setCount] = useState<{ checkedIn: number; capacity: number } | null>(null);
  const lastValid = useRef("");
  const lastScan = useRef({ code: "", at: 0 });

  const refresh = useCallback(async () => {
    if (!eventId) return;
    try {
      const [s, l] = await Promise.all([API.get("/organizer/scan-stats", { params: { eventId } }), API.get("/organizer/scans", { params: { eventId, limit: 6 } })]);
      setCount({ checkedIn: s.data.checkedIn, capacity: s.data.capacity }); setLog(l.data.scans);
    } catch (e) { setApiErr(apiError(e, "Could not load gate stats.")); }
  }, [eventId]);
  useEffect(() => { setRes(null); setCount(null); setLog([]); refresh(); }, [refresh]);

  const submit = useCallback(async (raw: string) => {
    const ticketCode = raw.trim();
    if (!ticketCode || !eventId) return;
    setBusy(true); setApiErr("");
    try {
      const { data } = await API.post<ScanResult>("/organizer/scan", { ticketCode, eventId });
      setRes(data); setCount({ checkedIn: data.checkedIn, capacity: data.capacity || count?.capacity || 0 });
      if (data.result === "valid") lastValid.current = data.ticketCode;
      await refresh();
    } catch (e) { setApiErr(apiError(e, "Scan failed. Check your connection.")); }
    finally { setBusy(false); }
  }, [eventId, refresh, count?.capacity]);

  // camera
  const submitRef = useRef(submit); submitRef.current = submit;
  useEffect(() => {
    let cancelled = false; let scanner: Html5Qrcode | null = null; let started = false;
    setCam("starting"); setCamErr("");
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser cannot access a camera (HTTPS is required).");
        scanner = new Html5Qrcode("qr-reader");
        await scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: { width: 190, height: 190 } }, (text) => {
          const now = Date.now();
          if (text === lastScan.current.code && now - lastScan.current.at < 4000) return; // ignore the same frame burst
          lastScan.current = { code: text, at: now };
          submitRef.current(text);
        }, () => {});
        started = true;
        if (cancelled) { await scanner.stop().catch(() => {}); return; }
        setCam("on");
      } catch (err) {
        if (cancelled) return;
        setCam("off");
        const e = err as { name?: string; message?: string };
        const m = String(e.name || e.message || err);
        setCamErr(/NotAllowed|Permission/i.test(m) ? "Camera permission was denied. Allow camera access, or use manual lookup." : /NotFound|Devices/i.test(m) ? "No camera was found. Use manual lookup below." : "Camera unavailable. Use manual lookup below.");
      }
    })();
    return () => { cancelled = true; if (scanner && started) scanner.stop().then(() => scanner?.clear()).catch(() => {}); };
  }, []);

  const onManual = (e: FormEvent) => { e.preventDefault(); submit(code); };
  const simulateDup = () => { if (lastValid.current) submit(lastValid.current); else setApiErr("Scan a valid ticket first, then simulate a duplicate."); };

  const last = log.find((l) => l.result === "valid");
  const shown: ScanResult | null = res || (last ? { result: "valid", message: "", ticketCode: last.ticketCode, attendeeName: last.attendeeName, tierName: last.tierName, checkedIn: 0, capacity: 0 } : null);
  const tone = shown?.result === "valid" ? { box: "border-ok/30 bg-ok-soft text-ok", Icon: BadgeCheck, title: "Valid Ticket — Entry Granted" }
    : shown?.result === "duplicate" ? { box: "border-bad/30 bg-bad-soft text-bad", Icon: AlertTriangle, title: "Duplicate Scan — Already Checked In" }
    : { box: "border-bad/30 bg-bad-soft text-bad", Icon: XOctagon, title: "Invalid Ticket — Entry Denied" };

  return (
    <div className="min-h-screen bg-surface-alt">
      <header className="flex h-auto min-h-[64px] flex-wrap items-center justify-between gap-3 bg-navy px-4 py-3 text-white sm:px-[94px]">
        <Link to="/organizer" className="flex items-center gap-2 text-[15px] text-gray-300 hover:text-white"><ArrowLeft size={18} />Back to Organizer Studio</Link>
        <div className="flex items-center gap-2 font-display text-base font-semibold sm:text-lg">
          <span className={`h-2.5 w-2.5 rounded-full ${cam === "on" ? "bg-emerald-500" : "bg-gray-500"}`} />
          <span>{event?.gate || "Gate A"} ·</span>
          <span className="relative">{event ? event.title.split(":")[0] : loading ? "Loading…" : "No event"}{events.length > 1 && <select aria-label="Select event" value={eventId} onChange={(e) => select(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0">{events.map((e) => <option key={e.id} value={e.id} className="text-ink">{e.title}</option>)}</select>}</span>
        </div>
        <div className="font-mono text-sm text-gray-300 sm:text-[15px]">{count ? `${count.checkedIn} / ${count.capacity} Checked In` : "– / – Checked In"}</div>
      </header>

      {!loading && !event ? <p className="p-16 text-center text-ink-muted">Create an event to start scanning tickets.</p> : (
        <main className="mx-auto grid w-full max-w-[1088px] grid-cols-1 items-start gap-8 px-4 py-8 md:grid-cols-2 md:px-6">
          <section className="card p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl font-semibold text-ink sm:text-[32px]">QR Ticket Scanner</h1><Badge tone={cam === "on" ? "brand" : "neutral"} className={cam === "on" ? "!text-brand-dark" : ""}>{cam === "on" ? "Camera Active" : cam === "starting" ? "Starting camera…" : "Camera Off"}</Badge></div>
            <div className="relative mt-6 h-[280px] overflow-hidden rounded-3xl bg-navy sm:h-[320px]">
              <div id="qr-reader" className="absolute inset-0 [&_video]:h-full [&_video]:w-full [&_video]:object-cover [&_#qr-shaded-region]:!hidden" />
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <div className="grid h-[192px] w-[192px] place-items-center rounded-3xl border-2 border-brand-ring">{cam !== "on" && <ScanLine size={56} className="text-gray-400" />}</div>
              </div>
              <p className="pointer-events-none absolute inset-x-0 bottom-6 px-6 text-center text-sm text-gray-400">{cam !== "on" && camErr ? camErr : "Align attendee QR pass inside the frame"}</p>
            </div>
            <form onSubmit={onManual} className="mt-6">
              <label className="label" htmlFor="manual">Manual Ticket ID Lookup</label>
              <div className="flex gap-3">
                <input id="manual" className="field font-mono" value={code} onChange={(e) => setCode(e.target.value)} placeholder="TKT-0000-ABC" autoComplete="off" />
                <Button type="submit" disabled={busy || !code.trim()}>{busy ? "Checking…" : "Validate"}</Button>
              </div>
            </form>
          </section>

          <section className="space-y-6">
            {apiErr && <div role="alert" className="rounded-2xl border border-bad/20 bg-bad-soft px-5 py-3 text-sm text-bad">{apiErr}</div>}
            {shown ? (
              <div className={`flex items-start gap-4 rounded-3xl border px-4 py-5 sm:px-6 ${tone.box}`} role="status" aria-live="polite">
                <tone.Icon size={40} strokeWidth={1.6} className="mt-1 shrink-0 sm:mt-0 sm:size-[44px]" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2"><h2 className="font-display text-lg font-semibold leading-tight sm:text-[24px]">{tone.title}</h2><span className="whitespace-nowrap font-mono text-sm font-semibold">{shown.ticketCode}</span></div>
                  <p className="mt-1 text-[15px] opacity-90 sm:text-[17px]">{shown.result === "invalid" ? shown.message : <>{shown.attendeeName} · {shown.tierName}{shown.quantity && shown.quantity > 1 ? ` (admits ${shown.quantity})` : ""}{shown.result === "duplicate" && shown.checkedAt ? ` · scanned ${time(shown.checkedAt)}` : ""}</>}</p>
                </div>
              </div>
            ) : <div className="rounded-3xl border border-line bg-white px-6 py-5 text-ink-soft">Ready. Scan a QR pass or enter a ticket ID to validate entry.</div>}

            <div className="card p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold text-ink sm:text-[26px]">Recent Gate Scans</h2><button onClick={simulateDup} className="text-sm font-semibold text-brand">Simulate Duplicate Scan</button></div>
              {log.length === 0 ? <p className="mt-6 text-sm text-ink-muted">No scans yet for this event.</p> : (
                <ul className="mt-4">
                  {log.map((s, i) => (
                    <li key={`${s.ticketCode}-${s.at}-${i}`} className="flex items-center justify-between border-b border-line py-3 last:border-0">
                      <div><div className="text-[15px] font-medium text-ink">{s.attendeeName}</div><div className="font-mono text-sm text-ink-soft">{s.ticketCode} · {s.result === "duplicate" ? s.note || "Already scanned" : s.tierName}</div></div>
                      <Badge tone={s.result === "valid" ? "ok" : "bad"}>{s.result === "valid" ? "Checked In" : "Duplicate"}</Badge>
                    </li>
                  ))}
                </ul>)}
            </div>
          </section>
        </main>)}
    </div>
  );
}
