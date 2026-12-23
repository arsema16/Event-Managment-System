import { useState } from "react";
import { Link } from "react-router-dom";
import { AttendeeHeader, State } from "../../components/attendee";
import { useApi } from "../../lib/useApi";
import API from "../../lib/api";
import { coverFor, formatETB } from "../../lib/format";

interface Ev { id: string; title: string; date: string; location: string; city: string; imageUrl: string | null; price: number }

export default function SavedEvents() {
  const { data, loading, error, setData } = useApi<{ events: Ev[] }>("/attendee/saved");
  const [err, setErr] = useState("");
  const events = data?.events ?? [];
  const remove = async (id: string) => {
    try { await API.delete(`/attendee/saved/${id}`); setData({ events: events.filter((e) => e.id !== id) }); setErr(""); }
    catch { setErr("Could not remove this event. Please try again."); }
  };
  return (
    <>
      <AttendeeHeader title="Saved Events" subtitle="Bookmarked experiences ready to book in Ethiopian Birr before they sell out." />
      <State loading={loading} error={error}>
        <div className="flex items-end justify-between">
          <div>
            <h2 className="font-display text-[26px] font-semibold text-ink">Saved Events ({events.length})</h2>
            <p className="text-[15px] text-ink-soft">Experiences you bookmarked while exploring MELA.</p>
          </div>
          <Link to="/events" className="text-[15px] font-medium text-brand hover:underline">Browse More</Link>
        </div>
        {err && <div className="mt-4 text-sm text-bad">{err}</div>}
        {events.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-line bg-white p-10 text-center text-ink-muted">Nothing saved yet. Tap the heart on any event to bookmark it.</div>
        ) : (
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {events.map((e) => (
              <div key={e.id} className="card flex min-h-[160px] overflow-hidden rounded-[20px]">
                <img src={coverFor(e.id, e.imageUrl)} alt="" className="w-[160px] shrink-0 self-stretch object-cover" />
                <div className="flex min-w-0 flex-1 flex-col px-4 py-4">
                  <div className="font-mono text-[14px] text-brand">{new Date(e.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "2-digit" })} · {formatETB(e.price)}</div>
                  <div className="mt-1 font-display text-[19px] font-semibold leading-snug text-ink">{e.title}</div>
                  <div className="text-[14px] text-ink-soft">{e.location.includes(e.city) ? e.location : `${e.location}, ${e.city}`}</div>
                  <div className="mt-auto flex items-center justify-between pt-3">
                    <Link to={`/events/${e.id}`} className="rounded-xl bg-brand px-4 py-2 text-[14px] font-semibold text-white hover:bg-brand-dark">Get Tickets</Link>
                    <button onClick={() => remove(e.id)} className="text-[14px] font-medium text-ink-soft hover:text-bad">Remove</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </State>
    </>
  );
}
