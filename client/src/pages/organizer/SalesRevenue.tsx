import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import API, { apiError } from "../../lib/api";
import { Badge, Button, PageHeader, Stat } from "../../components/ui";
import { toneFor } from "../../components/ui/tone";
import { formatETB } from "../../lib/format";
import { ErrorBox, Spinner, Toast } from "../../components/organizer/shared";
import { useOrgEvents } from "../../components/organizer/helpers";
import { exportTable } from "../../components/organizer/exports";

interface Sales {
  feePercent: number; gross: number; fees: number; net: number; tickets: number; growthPct: number | null;
  byEvent: { eventId: string; title: string; tickets: number; gross: number; fee: number; net: number }[];
  byTier: { tier: string; tickets: number; gross: number }[];
  byDay: { date: string; revenue: number }[];
  orders: { id: string; orderId: string; buyer: string; event: string; ticketType: string; quantity: number; method: string; net: number; status: string; createdAt: string }[];
  payout: { method: string | null; phone: string | null; kycStatus: string };
}

const maskPhone = (p: string | null) => { if (!p) return ""; const d = p.replace(/\s/g, ""); return d.length > 7 ? `${d.slice(0, 4)} ${d.slice(4, 7)} ••• ${d.slice(-3)}` : p; };
const methodLabel = (m: string) => ({ telebirr: "Telebirr", cbe: "CBE Birr", chapa: "Chapa Card", card: "Chapa Card" } as Record<string, string>)[m.toLowerCase()] || m;
const short = (t: string) => (t === "General Admission" ? "GA" : t.replace(/ Mezzanine$/, ""));

export default function SalesRevenue() {
  const { events } = useOrgEvents();
  const [eventId, setEventId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [d, setD] = useState<Sales | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [menu, setMenu] = useState(false);
  const [paying, setPaying] = useState(false);

  const load = useCallback(() => API.get("/organizer/sales", { params: { eventId: eventId || undefined, from: from || undefined, to: to || undefined } })
    .then((r) => { setD(r.data); setErr(""); }).catch((e) => setErr(apiError(e, "Could not load sales."))), [eventId, from, to]);
  useEffect(() => { load(); }, [load]);

  const statement = (kind: "xlsx" | "pdf") => {
    setMenu(false); if (!d) return;
    if (d.orders.length === 0) { setMsg({ tone: "bad", text: "No orders to export yet." }); return; }
    exportTable(kind, { title: "Sales Statement", subtitle: `Gross ${formatETB(d.gross)} | Fees ${formatETB(d.fees)} (${d.feePercent}%) | Net ${formatETB(d.net)}`, filename: `mela-sales-statement-${Date.now()}`,
      head: ["Order", "Buyer", "Event", "Tier", "Qty", "Method", "Net (ETB)", "Status", "Date"],
      rows: d.orders.map((o) => [o.orderId, o.buyer, o.event, o.ticketType, o.quantity, methodLabel(o.method), o.net, "Settled", new Date(o.createdAt).toLocaleDateString()]) });
  };
  const payout = async () => {
    if (!d) return;
    if (!d.payout.method) { setMsg({ tone: "bad", text: "Set a payout method in Settings before requesting a payout." }); return; }
    if (d.payout.kycStatus !== "verified") { setMsg({ tone: "bad", text: "KYC verification is required before payouts. Contact support to get verified." }); return; }
    if (d.net <= 0) { setMsg({ tone: "bad", text: "No balance available for payout." }); return; }
    setPaying(true); setMsg(null);
    try { const { data } = await API.post("/organizer/payout-request", { amount: d.net }); setMsg({ tone: "ok", text: data.message }); }
    catch (e) { setMsg({ tone: "bad", text: apiError(e) }); }
    finally { setPaying(false); }
  };

  const header = <PageHeader title="Sales & Revenue" subtitle="Track gross ETB ticket sales, MELA platform fees, and Telebirr payouts." actions={<>
    <div className="relative">
      <Button variant="ghost" size="sm" className="!py-3" disabled={!d || d.orders.length === 0} onClick={() => setMenu((m) => !m)}><Download size={16} />{!d || d.orders.length === 0 ? "No Data" : "Download Statement"}</Button>
      {menu && <div className="absolute right-0 z-20 mt-2 w-40 overflow-hidden rounded-xl border border-line bg-white text-sm shadow-pop"><button className="block w-full px-4 py-2.5 text-left hover:bg-surface-alt" onClick={() => statement("xlsx")}>Excel (.xlsx)</button><button className="block w-full px-4 py-2.5 text-left hover:bg-surface-alt" onClick={() => statement("pdf")}>PDF</button></div>}
    </div>
    <Button size="sm" className="!py-3" disabled={!d || paying || !d.payout.method || d.payout.kycStatus !== "verified" || d.net <= 0} onClick={payout} title={!d ? "Loading…" : !d.payout.method ? "Set a payout method in Settings first" : d.payout.kycStatus !== "verified" ? "KYC verification required" : d.net <= 0 ? "No balance available" : "Request instant payout"}>{paying ? "Sending…" : !d || !d.payout.method ? "No Payout Method" : d.payout.kycStatus !== "verified" ? "KYC Required" : d.net <= 0 ? "No Balance" : "Request Instant Payout"}</Button></>} />;

  if (err && !d) return <>{header}<ErrorBox onRetry={load}>{err}</ErrorBox></>;
  if (!d) return <>{header}<Spinner /></>;

  return (
    <>
      {header}
      {msg && <Toast tone={msg.tone}>{msg.text}{msg.tone === "bad" && msg.text.includes("payout method") && <Link to="/organizer/settings" className="ml-2 font-semibold underline">Go to Settings</Link>}</Toast>}
      {!d.payout.method && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warn bg-warn-soft px-4 py-3 text-sm text-warn sm:px-5">
          <span>Set a payout method in Settings to enable instant payouts.</span>
          <Link to="/organizer/settings" className="font-semibold underline">Set up now</Link>
        </div>
      )}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <Stat label="Gross Ticket Sales" value={formatETB(d.gross)} hint={d.growthPct === null ? `${d.tickets} tickets sold` : `${d.growthPct >= 0 ? "+" : ""}${d.growthPct}% vs last 30 days`} hintTone="ok" />
        <Stat label={`Platform Fees (${d.feePercent}%)`} value={formatETB(d.fees)} hint="Includes Telebirr & Chapa processing" />
        <div className="card p-6"><div className="text-sm text-ink-soft">Available for Payout</div><div className="mt-2 font-display text-3xl font-bold text-ok">{formatETB(d.net)}</div><div className="mt-1 text-sm text-ok">Ready for instant settlement</div></div>
      </div>

      <div className="card mt-6 flex flex-wrap items-center justify-between gap-4 p-4 sm:p-6">
        <div>
          <h2 className="text-xl font-semibold text-ink sm:text-2xl">Payout Settlement Destination</h2>
          <p className="mt-1 text-sm text-ink-soft">{d.payout.method ? `${d.payout.method}${d.payout.phone ? ` · ${maskPhone(d.payout.phone)}` : ""} · ${d.payout.kycStatus === "verified" ? "Verified" : "Unverified"} ETB Account` : "No payout method set yet."}</p>
        </div>
        <Link to="/organizer/settings"><Button variant="ghost" size="sm">Update Account</Button></Link>
      </div>

      <div className="card mt-6 overflow-hidden">
        <div className="flex items-center justify-between p-4 sm:p-6"><h2 className="text-xl font-semibold text-ink sm:text-2xl">Recent Ticket Orders</h2><span className="text-sm text-ink-soft">Latest orders</span></div>
        <div className="overflow-x-auto">
          <table className="w-full border-t border-line">
            <thead className="bg-surface-alt"><tr><th className="th">Order ID</th><th className="th">Buyer</th><th className="th">Event & Tier</th><th className="th">Method</th><th className="th">Net ETB</th><th className="th">Status</th></tr></thead>
            <tbody className="divide-y divide-line">
              {d.orders.length === 0 ? <tr><td className="td text-ink-muted" colSpan={6}>No orders yet.</td></tr> : d.orders.slice(0, 8).map((o) => (
                <tr key={o.id}><td className="td whitespace-nowrap font-mono font-medium">{o.orderId}</td><td className="td font-medium">{o.buyer}</td><td className="td">{o.event.split(":")[0]} · {o.quantity} × {short(o.ticketType)}</td><td className="td whitespace-nowrap">{methodLabel(o.method)}</td><td className="td whitespace-nowrap font-mono font-semibold">{formatETB(o.net)}</td><td className="td"><Badge tone={toneFor("settled")}>Settled</Badge></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <h2 className="mt-10 font-display text-xl font-semibold text-ink sm:text-2xl">Detailed analytics</h2>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div><label className="label">Event</label><select className="field w-full !bg-white sm:!w-auto sm:min-w-[240px]" value={eventId} onChange={(e) => setEventId(e.target.value)}><option value="">All events</option>{events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></div>
        <div><label className="label">From</label><input type="date" className="field !bg-white" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><label className="label">To</label><input type="date" className="field !bg-white" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        {(eventId || from || to) && <button className="pb-3 text-sm font-medium text-brand" onClick={() => { setEventId(""); setFrom(""); setTo(""); }}>Clear</button>}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
        <div className="card p-4 sm:p-6">
          <h2 className="text-lg font-semibold text-ink sm:text-xl">Revenue by day</h2>
          {d.byDay.length === 0 ? <p className="py-16 text-center text-sm text-ink-muted">No sales in this period.</p> : (
            <div className="mt-4 h-[240px]"><ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.byDay}><CartesianGrid vertical={false} stroke="#E5E7EB" /><XAxis dataKey="date" tickFormatter={(v: string) => v.slice(5)} tick={{ fontSize: 12 }} stroke="#9CA3AF" /><YAxis tick={{ fontSize: 12 }} stroke="#9CA3AF" width={60} /><Tooltip formatter={(v) => formatETB(Number(v))} /><Bar dataKey="revenue" fill="#4F46E5" radius={[8, 8, 0, 0]} /></BarChart>
            </ResponsiveContainer></div>)}
        </div>
        <div className="card p-4 sm:p-6">
          <h2 className="text-lg font-semibold text-ink sm:text-xl">By ticket tier</h2>
          {d.byTier.length === 0 ? <p className="mt-6 text-sm text-ink-muted">No data.</p> : <ul className="mt-4 divide-y divide-line">{d.byTier.map((t) => <li key={t.tier} className="flex justify-between py-3 text-sm"><span>{t.tier} <span className="text-ink-muted">· {t.tickets}</span></span><span className="font-mono font-semibold">{formatETB(t.gross)}</span></li>)}</ul>}
        </div>
      </div>

      <div className="card mt-6 overflow-hidden">
        <div className="p-4 sm:p-6"><h2 className="text-xl font-semibold text-ink sm:text-2xl">Revenue by Event</h2></div>
        <div className="overflow-x-auto">
          <table className="w-full border-t border-line">
            <thead className="bg-surface-alt"><tr><th className="th">Event</th><th className="th">Tickets</th><th className="th">Gross</th><th className="th">Fee</th><th className="th">Net</th></tr></thead>
            <tbody className="divide-y divide-line">{d.byEvent.length === 0 ? <tr><td className="td text-ink-muted" colSpan={5}>No events.</td></tr> : d.byEvent.map((e) => <tr key={e.eventId}><td className="td font-medium">{e.title}</td><td className="td whitespace-nowrap">{e.tickets}</td><td className="td whitespace-nowrap">{formatETB(e.gross)}</td><td className="td whitespace-nowrap">{formatETB(e.fee)}</td><td className="td whitespace-nowrap font-semibold">{formatETB(e.net)}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
    </>
  );
}
