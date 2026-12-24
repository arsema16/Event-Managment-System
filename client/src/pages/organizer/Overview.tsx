import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, ScanLine } from "lucide-react";
import API, { apiError } from "../../lib/api";
import { Badge, Button, PageHeader, Stat } from "../../components/ui";
import { toneFor } from "../../components/ui/tone";
import { formatETB, formatDay } from "../../lib/format";
import { ErrorBox, Spinner } from "../../components/organizer/shared";
import { statusLabel } from "../../components/organizer/helpers";

interface Dash {
  totalEvents: number; activeEvents: number; ticketsSold: number; ticketsGrowthPct: number | null; totalRevenue: number; attendanceRate: number;
  last7: { day: string; date: string; revenue: number }[]; last7Total: number;
  recent: { id: string; name: string; quantity: number; ticketType: string; amount: number }[];
  performance: { id: string; title: string; date: string; sold: number; capacity: number; revenue: number; status: string }[];
}

export default function Overview() {
  const [d, setD] = useState<Dash | null>(null);
  const [error, setError] = useState("");
  const load = () => API.get("/organizer/dashboard").then((r) => { setD(r.data); setError(""); }).catch((e) => setError(apiError(e, "Could not load your dashboard.")));
  useEffect(() => { load(); }, []);

  const header = (
    <PageHeader title="Organizer Overview" subtitle="Real-time ticket sales, attendance tracking, and event publishing." actions={<>
      <Link to="/organizer/scanner"><Button variant="ghost" size="sm" className="!py-3"><ScanLine size={18} className="text-brand" />Gate Scanner</Button></Link>
      <Link to="/organizer/events/new"><Button size="sm" className="!py-3"><Plus size={18} />Create Event</Button></Link>
    </>} />
  );
  if (error) return <>{header}<ErrorBox onRetry={load}>{error}</ErrorBox></>;
  if (!d) return <>{header}<Spinner /></>;

  const sorted = [...d.last7].map((x) => x.revenue).sort((a, b) => b - a);
  const max = Math.max(...d.last7.map((x) => x.revenue), 1);
  const shade = (v: number) => (v > 0 && v === sorted[0] ? "bg-brand" : v > 0 && v === sorted[1] ? "bg-brand-ring" : "bg-[#F0EEFF]");

  return (
    <>
      {header}
      <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
        <Stat label="Total Events" value={d.totalEvents} hint={`${d.activeEvents} active now`} />
        <Stat label="Tickets Sold" value={d.ticketsSold.toLocaleString("en-US")} hint={d.ticketsGrowthPct === null ? "Selling since launch" : `${d.ticketsGrowthPct >= 0 ? "+" : ""}${d.ticketsGrowthPct}% vs last month`} hintTone="ok" />
        <Stat label="Total Revenue" value={formatETB(d.totalRevenue)} hint="Net payouts ready" hintTone="ok" />
        <Stat label="Attendance Rate" value={`${d.attendanceRate}%`} hint="QR check-in verified" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
        <div className="card p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-semibold text-ink sm:text-2xl">Ticket Revenue (Last 7 Days)</h2>
            <span className="font-mono text-sm font-medium text-brand">{formatETB(d.last7Total)}</span>
          </div>
          <div className="mt-8 flex h-[170px] items-end gap-3">
            {d.last7.map((x) => (
              <div key={x.date} className="flex-1" title={formatETB(x.revenue)}>
                <div className={`w-full rounded-t-xl ${shade(x.revenue)}`} style={{ height: `${Math.max(8, (x.revenue / max) * 160)}px` }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-3">{d.last7.map((x) => <div key={x.date} className="flex-1 text-center text-xs font-medium text-ink-soft sm:text-sm">{x.day}</div>)}</div>
        </div>

        <div className="card p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-ink sm:text-2xl">Recent Transactions</h2>
            <Link to="/organizer/sales" className="text-sm font-medium text-brand">View All</Link>
          </div>
          {d.recent.length === 0 ? <p className="mt-8 text-sm text-ink-muted">No ticket sales yet.</p> : (
            <ul className="mt-5">
              {d.recent.slice(0, 4).map((t) => (
                <li key={t.id} className="flex items-center justify-between border-b border-line py-3 last:border-0">
                  <div><div className="text-[15px] font-medium text-ink">{t.name}</div><div className="text-sm text-ink-soft">{t.quantity} × {t.ticketType}</div></div>
                  <div className="font-mono text-sm font-semibold text-ink">+{formatETB(t.amount)}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="card mt-6 overflow-hidden">
        <div className="flex items-center justify-between p-4 sm:p-6"><h2 className="text-xl font-semibold text-ink sm:text-2xl">Event Performance</h2><Link to="/organizer/events" className="text-sm font-medium text-brand">Manage Events</Link></div>
        {d.performance.length === 0 ? <p className="border-t border-line p-6 text-sm text-ink-muted">You have not created any events yet.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full border-t border-line">
              <thead className="bg-surface-alt"><tr><th className="th">Event</th><th className="th">Date</th><th className="th">Sold</th><th className="th">Revenue</th><th className="th">Status</th></tr></thead>
              <tbody className="divide-y divide-line">
                {d.performance.map((e) => (
                  <tr key={e.id}>
                    <td className="td font-medium"><Link to={`/organizer/tickets?event=${e.id}`} className="hover:text-brand">{e.title}</Link></td>
                    <td className="td whitespace-nowrap text-ink-soft">{formatDay(e.date)}</td>
                    <td className="td whitespace-nowrap">{e.sold} / {e.capacity}</td>
                    <td className="td whitespace-nowrap">{formatETB(e.revenue)}</td>
                    <td className="td"><Badge tone={toneFor(statusLabel(e.status))}>{statusLabel(e.status)}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
