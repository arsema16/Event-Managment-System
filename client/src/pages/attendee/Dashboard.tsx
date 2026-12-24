import { Link } from "react-router-dom";
import { AttendeeHeader, State, type TicketItem } from "../../components/attendee";
import { useApi } from "../../lib/useApi";
import { Button } from "../../components/ui";
import { coverFor, formatETB, formatEventDate } from "../../lib/format";
import { useAuth } from "../../lib/authContext";

interface Dash {
  name: string;
  stats: { totalTickets: number; activePasses: number; allActive: boolean; upcomingCount: number; nextEventDate: string | null; savedCount: number; sellingFastCount: number };
  recent: TicketItem[];
}

function StatCard({ label, value, hint, tone }: { label: string; value: number; hint: string; tone: "ok" | "brand" | "muted" }) {
  const c = tone === "ok" ? "text-ok" : tone === "brand" ? "text-brand" : "text-ink-soft";
  return (
    <div className="card rounded-[20px] px-4 py-5 sm:px-6 sm:py-6">
      <div className="text-[15px] text-ink-soft">{label}</div>
      <div className="mt-3 font-display text-[44px] font-bold leading-none text-ink">{value}</div>
      <div className={`mt-4 text-[15px] ${c}`}>{hint}</div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data, loading, error } = useApi<Dash>("/attendee/dashboard");
  const first = (data?.name || user?.name || "").split(" ")[0];
  const s = data?.stats;
  return (
    <>
      <AttendeeHeader title={`Welcome back, ${first}`} subtitle="Manage your digital passes, upcoming plans, and saved experiences." />
      <State loading={loading} error={error}>
        {s && (
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3">
              <StatCard label="Total Tickets Purchased" value={s.totalTickets} tone={s.allActive ? "ok" : "muted"}
                hint={s.totalTickets === 0 ? "No tickets yet" : s.allActive ? "All passes active" : `${s.activePasses} passes active`} />
              <StatCard label="Upcoming Events" value={s.upcomingCount} tone="muted"
                hint={s.nextEventDate ? `Next: ${new Date(s.nextEventDate).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "2-digit" })}` : "Nothing scheduled"} />
              <StatCard label="Saved Events" value={s.savedCount} tone="brand"
                hint={s.savedCount === 0 ? "Save events to see them here" : s.sellingFastCount ? `${s.sellingFastCount} selling fast` : "Ready to book"} />
            </div>
            <section className="card mt-8 rounded-[20px] p-4 sm:p-6">
              <div className="flex items-center justify-between">
                <span className="text-[15px] text-ink-soft">Recent purchases</span>
                <Link to="/attendee/tickets" className="text-[15px] font-medium text-brand hover:underline">View All Tickets</Link>
              </div>
              {data!.recent.length === 0 ? (
                <p className="py-10 text-center text-ink-muted">You have not purchased any tickets yet. <Link to="/events" className="text-brand">Explore events</Link></p>
              ) : (
                <ul className="mt-6">
                  {data!.recent.map((t, i) => (
                    <li key={t.id} className={`flex flex-wrap items-center gap-4 py-4 ${i > 0 ? "border-t border-line" : ""}`}>
                      <img src={coverFor(t.event.id, t.event.imageUrl)} alt="" className="h-[63px] w-[63px] shrink-0 rounded-xl object-cover" />
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-[16px] font-medium text-ink sm:text-[18px]">{t.event.title}</div>
                        <div className="text-[13px] text-ink-soft sm:text-[15px]">{formatEventDate(t.event.date)} · {t.event.location} · {t.quantity} × {t.tier} · {formatETB(t.totalAmount)}</div>
                      </div>
                      <span className="rounded-lg border border-line bg-surface-alt px-3 py-1.5 font-mono text-[13px] text-ink-soft sm:text-[14px]">{t.ticketCode}</span>
                      <Link to={`/tickets/${t.ticketCode}`}><Button variant={i === 0 ? "primary" : "ghost"} size="sm" className="!py-2.5">View QR Ticket</Button></Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </State>
    </>
  );
}
