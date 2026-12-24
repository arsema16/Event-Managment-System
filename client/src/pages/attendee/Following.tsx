import { useState } from "react";
import { Link } from "react-router-dom";
import { BadgeCheck } from "lucide-react";
import { AttendeeHeader, Avatar, State } from "../../components/attendee";
import { useApi } from "../../lib/useApi";
import API from "../../lib/api";
import { formatETB } from "../../lib/format";

interface Ev { id: string; title: string; date: string; location: string; city: string; price: number }
interface Org { id: string; name: string; city: string | null; bio: string | null; avatarUrl: string | null; verified: boolean; upcoming: Ev[] }

export default function Following() {
  const { data, loading, error, setData } = useApi<{ organizers: Org[] }>("/attendee/following");
  const [err, setErr] = useState("");
  const orgs = data?.organizers ?? [];
  const unfollow = async (id: string) => {
    try { await API.delete(`/attendee/following/${id}`); setData({ organizers: orgs.filter((o) => o.id !== id) }); setErr(""); }
    catch { setErr("Could not unfollow this organizer. Please try again."); }
  };
  return (
    <>
      <AttendeeHeader title="Following" subtitle="Organizers you follow and what they have coming up." />
      <State loading={loading} error={error}>
        <div className="flex items-end justify-between">
          <span className="text-[15px] text-ink-soft">Following {orgs.length} organizer{orgs.length === 1 ? "" : "s"}</span>
          <Link to="/events" className="text-[15px] font-medium text-brand hover:underline">Discover Events</Link>
        </div>
        {err && <div className="mt-4 text-sm text-bad">{err}</div>}
        {orgs.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-line bg-white p-10 text-center text-ink-muted">You are not following anyone yet. Open an event and choose "Follow Organizer" to see their events here.</div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
            {orgs.map((o) => (
              <div key={o.id} className="card rounded-[20px] p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <Avatar name={o.name} src={o.avatarUrl} size={48} />
                  <div className="min-w-0 flex-1">
                    <Link to={`/organizers/${o.id}`} className="flex items-center gap-1.5 font-display text-[18px] font-semibold text-ink hover:underline">{o.name}{o.verified && <BadgeCheck size={16} className="text-brand" />}</Link>
                    {o.city && <div className="text-[13px] text-ink-soft">{o.city}</div>}
                  </div>
                  <button onClick={() => unfollow(o.id)} className="text-[14px] font-medium text-ink-soft hover:text-bad">Unfollow</button>
                </div>
                <div className="mt-4 space-y-2 border-t border-line pt-3">
                  {o.upcoming.length === 0 ? <div className="text-[14px] text-ink-muted">No upcoming events right now.</div> : o.upcoming.map((e) => (
                    <Link key={e.id} to={`/events/${e.id}`} className="flex items-center justify-between gap-3 text-[14px] hover:text-brand">
                      <span className="min-w-0 truncate font-medium text-ink">{e.title}</span>
                      <span className="shrink-0 font-mono text-[13px] text-ink-soft">{new Date(e.date).toLocaleDateString("en-US", { month: "short", day: "2-digit" })} · {formatETB(e.price)}</span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </State>
    </>
  );
}
