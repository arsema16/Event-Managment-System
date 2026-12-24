import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, ScanLine, Search } from "lucide-react";
import API, { apiError } from "../../lib/api";
import { Badge, Button, Empty, PageHeader, Pills } from "../../components/ui";
import { formatETB } from "../../lib/format";
import { ErrorBox, EventSelect, Spinner, Toast } from "../../components/organizer/shared";
import { useOrgEvents, useSelectedEvent } from "../../components/organizer/helpers";
import { exportTable } from "../../components/organizer/exports";

interface Row { id: string; ticketCode: string; name: string; email: string; ticketType: string; quantity: number; paid: number; status: string; checkedInAt: string | null }
interface Data { event: { id: string; title: string; gate: string; capacity: number }; stats: { total: number; checkedIn: number; pending: number; arrivalRate: number }; tiers: string[]; attendees: Row[] }
type Filter = "all" | "checked-in" | "pending";

export default function Attendees() {
  const { events, loading, error, reload } = useOrgEvents();
  const [event, select] = useSelectedEvent(events);
  const [filter, setFilter] = useState<Filter>("all");
  const [tier, setTier] = useState("");
  const [q, setQ] = useState("");
  const [dq, setDq] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const [msg, setMsg] = useState("");
  const eventId = event?.id;

  useEffect(() => { const t = setTimeout(() => setDq(q), 250); return () => clearTimeout(t); }, [q]);
  const load = useCallback(async () => {
    if (!eventId) return;
    setBusy(true);
    try { const { data } = await API.get("/organizer/attendees", { params: { eventId, q: dq || undefined, tier: tier || undefined, status: filter === "all" ? undefined : filter } }); setData(data); setErr(""); }
    catch (e) { setErr(apiError(e, "Could not load attendees.")); }
    finally { setBusy(false); }
  }, [eventId, dq, tier, filter]);
  useEffect(() => { load(); }, [load]);

  const toggle = async (r: Row) => {
    setMsg("");
    try { await API.patch(`/organizer/registrations/${r.id}/check-in`, { checkedIn: r.status !== "checked-in" }); await load(); }
    catch (e) { setErr(apiError(e)); }
  };
  const doExport = (kind: "xlsx" | "pdf") => {
    setMenu(false); if (!data) return;
    exportTable(kind, { title: `Attendee Roster - ${data.event.title}`, subtitle: `${data.stats.total} tickets, ${data.stats.checkedIn} checked in`, filename: `mela-roster-${data.event.id.slice(0, 8)}`,
      head: ["Attendee", "Email", "Ticket ID", "Tier", "Qty", "Paid (ETB)", "Status", "Checked in at"],
      rows: data.attendees.map((r) => [r.name, r.email, r.ticketCode, r.ticketType, r.quantity, r.paid, r.status === "checked-in" ? "Checked In" : "Pending", r.checkedInAt ? new Date(r.checkedInAt).toLocaleString() : ""]) });
  };

  const header = <PageHeader title="Attendees & Check-In" subtitle="Verify digital QR passes, manage guest check-in, and export attendee rosters." actions={<>
    <div className="relative">
      <Button variant="ghost" size="sm" className="!py-3" disabled={!data} onClick={() => setMenu((m) => !m)}><Download size={16} />Export Roster</Button>
      {menu && <div className="absolute right-0 z-20 mt-2 w-40 overflow-hidden rounded-xl border border-line bg-white text-sm shadow-pop"><button className="block w-full px-4 py-2.5 text-left hover:bg-surface-alt" onClick={() => doExport("xlsx")}>Excel (.xlsx)</button><button className="block w-full px-4 py-2.5 text-left hover:bg-surface-alt" onClick={() => doExport("pdf")}>PDF</button></div>}
    </div>
    <Link to={`/organizer/scanner${eventId ? `?event=${eventId}` : ""}`}><Button size="sm" className="!py-3"><ScanLine size={18} />Open Live QR Scanner</Button></Link></>} />;

  if (loading) return <>{header}<Spinner /></>;
  if (error) return <>{header}<ErrorBox onRetry={reload}>{error}</ErrorBox></>;
  if (!event) return <>{header}<Empty>You have no events yet, so there are no attendees.</Empty></>;
  const s = data?.stats;

  return (
    <>
      {header}
      {msg && <Toast tone="ok">{msg}</Toast>}
      {err && <div className="mb-6"><ErrorBox>{err}</ErrorBox></div>}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div className="card p-6"><div className="text-sm text-ink-soft">Total Registered</div><div className="mt-2 font-display text-3xl font-bold">{s?.total ?? "–"}</div><div className="relative mt-1 truncate text-sm text-ink-soft" title="Click to switch event">{event.title.split(":")[0]} <span className="text-brand">▾</span><EventSelect events={events} value={event.id} onChange={(id) => { select(id); setTier(""); }} className="!absolute !inset-0 !h-full !w-full cursor-pointer !border-0 !bg-transparent !p-0 opacity-0" /></div></div>
        <div className="card p-6"><div className="text-sm text-ink-soft">Checked In</div><div className="mt-2 font-display text-3xl font-bold text-ok">{s?.checkedIn ?? "–"}</div><div className="mt-1 text-sm text-ink-soft">{s?.arrivalRate ?? 0}% arrival rate</div></div>
        <div className="card p-6"><div className="text-sm text-ink-soft">Pending Arrival</div><div className="mt-2 font-display text-3xl font-bold">{s?.pending ?? "–"}</div><div className="mt-1 text-sm text-ink-soft">{event.gate} open</div></div>
      </div>
      <div className="mt-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <Pills<Filter> options={[{ id: "all", label: "All Guests" }, { id: "checked-in", label: "Checked In" }, { id: "pending", label: "Pending" }]} value={filter} onChange={setFilter} />
          {data && data.tiers.length > 1 && <select aria-label="Filter by tier" className="field !w-auto !py-2 text-sm" value={tier} onChange={(e) => setTier(e.target.value)}><option value="">All tiers</option>{data.tiers.map((t) => <option key={t}>{t}</option>)}</select>}
        </div>
        <div className="relative w-full md:w-[380px]"><Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or ticket ID..." className="field !bg-white pl-11" /></div>
      </div>
      <div className="card mt-6 overflow-hidden">
        {busy && !data ? <Spinner /> : !data || data.attendees.length === 0 ? <p className="p-10 text-center text-ink-muted">{q || tier || filter !== "all" ? "No guests match your filters." : "No tickets have been sold for this event yet."}</p> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-surface-alt"><tr><th className="th">Attendee</th><th className="th">Ticket ID</th><th className="th">Tier</th><th className="th">Paid</th><th className="th">Status</th><th className="th text-right">Check-In</th></tr></thead>
              <tbody className="divide-y divide-line">
                {data.attendees.map((r) => {
                  const done = r.status === "checked-in";
                  return (
                    <tr key={r.id}>
                      <td className="td"><div className="font-medium">{r.name}</div><div className="text-ink-soft">{r.email}</div></td>
                      <td className="td whitespace-nowrap font-mono font-medium">{r.ticketCode}</td>
                      <td className="td whitespace-nowrap">{r.quantity} × {r.ticketType}</td>
                      <td className="td whitespace-nowrap">{formatETB(r.paid)}</td>
                      <td className="td"><Badge tone={done ? "ok" : "warn"}>{done ? "Checked In" : "Pending"}</Badge></td>
                      <td className="td text-right">{done
                        ? <button onClick={() => toggle(r)} className="rounded-xl border border-line bg-white px-4 py-1.5 text-sm font-medium hover:bg-surface-alt">Undo</button>
                        : <button onClick={() => toggle(r)} className="rounded-xl bg-brand px-4 py-1.5 text-sm font-semibold text-white hover:bg-brand-dark">Check In</button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
