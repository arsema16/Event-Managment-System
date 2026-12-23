import { useState } from "react";
import { Link } from "react-router-dom";
import { AttendeeHeader, State, type TicketItem } from "../../components/attendee";
import { useApi } from "../../lib/useApi";
import { coverFor, formatETB, formatEventDate } from "../../lib/format";

interface Resp { tickets: TicketItem[]; counts: { orders: number; passes: number; all: number; active: number; past: number } }
type F = "all" | "active" | "past";

function badge(t: TicketItem) {
  if (t.active) return { label: "Active Pass", cls: "bg-ok-soft text-ok" };
  if (t.status === "checked-in") return { label: "Checked In", cls: "bg-gray-100 text-ink-soft" };
  if (t.status === "cancelled") return { label: "Cancelled", cls: "bg-bad-soft text-bad" };
  if (t.status === "refunded") return { label: "Refunded", cls: "bg-warn-soft text-warn" };
  return { label: "Past Event", cls: "bg-gray-100 text-ink-soft" };
}

export default function MyTickets() {
  const { data, loading, error } = useApi<Resp>("/attendee/tickets");
  const [f, setF] = useState<F>("all");
  const c = data?.counts;
  const list = (data?.tickets ?? []).filter((t) => f === "all" || (f === "active" ? t.active : !t.active));
  const pills: { id: F; label: string }[] = [
    { id: "all", label: `All (${c?.all ?? 0})` }, { id: "active", label: `Active (${c?.active ?? 0})` }, { id: "past", label: `Past (${c?.past ?? 0})` },
  ];
  return (
    <>
      <AttendeeHeader title="My Digital Tickets" subtitle="Access your MELA QR passes and ETB order receipts anytime." />
      <State loading={loading} error={error}>
        <div className="card flex flex-wrap items-center justify-between gap-4 rounded-[20px] p-6">
          <div>
            <h2 className="font-display text-[26px] font-semibold text-ink">All Digital Tickets ({c?.orders ?? 0} Orders · {c?.passes ?? 0} Passes)</h2>
            <p className="mt-1 text-[15px] text-ink-soft">Present your MELA QR pass at the venue entrance for instant contactless check-in.</p>
          </div>
          <div className="flex gap-2">
            {pills.map((p) => (
              <button key={p.id} onClick={() => setF(p.id)} className={`rounded-xl border px-4 py-2 text-[15px] font-medium ${f === p.id ? "border-brand-soft bg-brand-soft text-brand-dark" : "border-line bg-white text-ink-soft hover:bg-surface-alt"}`}>{p.label}</button>
            ))}
          </div>
        </div>
        {list.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-line bg-white p-10 text-center text-ink-muted">No tickets here yet. <Link to="/events" className="text-brand">Explore events</Link></div>
        ) : (
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {list.map((t) => {
              const b = badge(t);
              return (
                <div key={t.id} className="card rounded-[20px] p-6">
                  <div className="flex items-center gap-4">
                    <img src={coverFor(t.event.id, t.event.imageUrl)} alt="" className="h-[63px] w-[63px] shrink-0 rounded-xl object-cover" />
                    <div className="min-w-0">
                      <span className={`inline-block rounded-full px-3 py-0.5 text-[13px] font-medium ${b.cls}`}>{b.label}</span>
                      <div className="font-display text-[18px] font-medium leading-tight text-ink">{t.event.title}</div>
                      <div className="text-[14px] text-ink-soft">{formatEventDate(t.event.date)} · {t.event.location}</div>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between rounded-xl border border-line bg-surface-alt px-4 py-3 text-[15px]">
                    <span>{t.quantity} × {t.tier}</span>
                    <span className="font-mono text-[14px]">{formatETB(t.totalAmount)} · {t.ticketCode}</span>
                  </div>
                  <div className="mt-4 flex gap-3">
                    {t.active ? (
                      <>
                        <Link to={`/tickets/${t.ticketCode}`} className="flex-1 rounded-xl bg-brand py-3 text-center text-[15px] font-semibold text-white hover:bg-brand-dark">Open QR Pass</Link>
                        <Link to={`/events/${t.event.id}`} className="rounded-xl border border-line bg-surface-alt px-6 py-3 text-[15px] font-semibold text-ink hover:bg-white">Event Info</Link>
                      </>
                    ) : (
                      <Link to={`/tickets/${t.ticketCode}`} className="flex-1 rounded-xl border border-line bg-surface-alt py-3 text-center text-[15px] font-semibold text-ink hover:bg-white">View Receipt &amp; Pass</Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </State>
    </>
  );
}
