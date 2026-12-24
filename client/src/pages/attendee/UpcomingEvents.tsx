import { Link } from "react-router-dom";
import { CalendarPlus } from "lucide-react";
import { AttendeeHeader, State } from "../../components/attendee";
import { useApi } from "../../lib/useApi";
import { Button } from "../../components/ui";

interface Row { ticketCode: string; quantity: number; event: { id: string; title: string; date: string; endDate: string | null; location: string; city: string; doorsOpen: string | null } }

const time = (d: string) => new Date(d).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
function inDays(d: string): string | null {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const ev = new Date(d); ev.setHours(0, 0, 0, 0);
  const n = Math.round((+ev - +start) / 864e5);
  if (n === 0) return "Today"; if (n === 1) return "Tomorrow"; if (n > 1 && n <= 7) return `In ${n} days`; return null;
}
const ics = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

function syncAll(rows: Row[]) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//MELA//Tickets//EN"];
  for (const { event: e } of rows) {
    const s = new Date(e.date), end = e.endDate ? new Date(e.endDate) : new Date(+s + 3 * 36e5);
    lines.push("BEGIN:VEVENT", `UID:${e.id}@mela`, `DTSTAMP:${ics(new Date())}`, `DTSTART:${ics(s)}`, `DTEND:${ics(end)}`,
      `SUMMARY:${e.title.replace(/[,;]/g, " ")}`, `LOCATION:${`${e.location}, ${e.city}`.replace(/[,;]/g, " ")}`, "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  const url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
  const a = document.createElement("a"); a.href = url; a.download = "mela-events.ics"; a.click(); URL.revokeObjectURL(url);
}

export default function UpcomingEvents() {
  const { data, loading, error } = useApi<{ events: Row[] }>("/attendee/upcoming");
  const rows = data?.events ?? [];
  return (
    <>
      <AttendeeHeader title="Upcoming Events" subtitle="Your chronological schedule, venue doors times, and quick QR passes." />
      <State loading={loading} error={error}>
        <section className="card rounded-[20px] p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="text-[15px] text-ink-soft">{rows.length} confirmed booking{rows.length === 1 ? "" : "s"}</span>
            <Button variant="ghost" size="sm" disabled={!rows.length} onClick={() => syncAll(rows)}><CalendarPlus size={18} />Sync All to Calendar</Button>
          </div>
          {rows.length === 0 ? (
            <p className="py-12 text-center text-ink-muted">No upcoming events. <Link to="/events" className="text-brand">Find something to attend</Link></p>
          ) : (
            <ul className="mt-6">
              {rows.map(({ event: e, ticketCode }, i) => {
                const d = new Date(e.date); const soon = inDays(e.date);
                return (
                  <li key={e.id} className={`flex flex-wrap items-center gap-3 py-5 ${i > 0 ? "border-t border-line" : ""}`}>
                    <div className={`grid h-[56px] w-[56px] shrink-0 place-items-center rounded-xl border leading-none ${i === 0 ? "border-brand-soft bg-brand-soft text-brand-dark" : "border-line bg-surface-alt text-ink"}`}>
                      <div className="-mb-3 text-[12px] font-semibold uppercase">{d.toLocaleDateString("en-US", { month: "short" })}</div>
                      <div className="font-display text-[24px] font-semibold">{String(d.getDate()).padStart(2, "0")}</div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-display text-[17px] font-semibold text-ink sm:text-[19px]">{e.title}</span>
                        {soon && <span className="rounded-full bg-warn-soft px-3 py-0.5 text-[13px] font-semibold text-warn">{soon}</span>}
                      </div>
                      <div className="text-[13px] text-ink-soft sm:text-[15px]">{e.doorsOpen ? `Doors ${e.doorsOpen} · ` : ""}Show {time(e.date)} · {e.location.includes(e.city) ? e.location : `${e.location}, ${e.city}`}</div>
                    </div>
                    <div className="flex w-full gap-2 sm:w-auto sm:gap-3">
                    <Link to={`/events/${e.id}`} className="flex-1 rounded-xl border border-line bg-white px-4 py-2.5 text-center text-[15px] font-semibold text-ink hover:bg-surface-alt sm:flex-none">Details</Link>
                    <Link to={`/tickets/${ticketCode}`} className="flex-1 rounded-xl bg-brand px-4 py-2.5 text-center text-[15px] font-semibold text-white hover:bg-brand-dark sm:flex-none">QR Pass</Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </State>
    </>
  );
}
