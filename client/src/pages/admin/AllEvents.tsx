import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { Badge, Empty, PageHeader } from "../../components/ui";
import { toneFor } from "../../components/ui/tone";
import { LoadState, NoteDialog, SearchBox, Toast, TBL, WRAP } from "../../components/admin";
import API, { apiError } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import { useToast } from "../../components/admin/helpers";

interface Ev { id: string; title: string; organizer: string; category: string; date: string; status: string }
interface Data { pendingApprovals: number; events: Ev[] }
const label = (s: string) => ({ approved: "Published", pending: "Pending", flagged: "Flagged", suspended: "Suspended", draft: "Draft", rejected: "Rejected", changes_requested: "Changes Requested" } as Record<string, string>)[s] ?? s;
const shortCat = (c: string) => { const f = c.split(" & ")[0]; return f === "Art" ? "Art & Culture" : f; };
const dateFmt = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });

export default function AllEvents() {
  const [q, setQ] = useState(""); const [dq, setDq] = useState(""); const [status, setStatus] = useState("");
  const [suspending, setSuspending] = useState<Ev | null>(null);
  useEffect(() => { const t = setTimeout(() => setDq(q), 300); return () => clearTimeout(t); }, [q]);
  const { data, loading, error, reload } = useApi<Data>("/admin/events", { q: dq, status });
  const toast = useToast();
  return (
    <div>
      <PageHeader title="All Platform Events" subtitle="Search, inspect, and moderate every published, draft, and completed event."
        actions={<Link to="/admin/approval" className="rounded-xl bg-brand px-6 py-3.5 text-[17px] font-semibold text-white hover:bg-brand-dark">Pending Approvals ({data?.pendingApprovals ?? 0})</Link>} />
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <SearchBox value={q} onChange={setQ} placeholder="Search events or organizers..." className="w-full max-w-full sm:max-w-[546px] [&_input]:bg-white [&_input]:py-4" />
        <div className="relative w-full sm:w-auto">
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="field w-full appearance-none bg-white pr-10 sm:w-[190px]">
            <option value="">All Statuses</option><option value="published">Published</option><option value="pending">Pending</option>
            <option value="flagged">Flagged</option><option value="draft">Draft</option><option value="suspended">Suspended</option><option value="changes_requested">Changes Requested</option>
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink-soft" />
        </div>
      </div>
      <LoadState loading={loading} error={error} onRetry={reload} hasData={!!data} />
      {data && (data.events.length === 0 ? <Empty>No events match your filters.</Empty> : (
        <section className="card overflow-hidden">
          <div className="overflow-x-auto">
          <table className={TBL}>
            <thead className="bg-surface-alt"><tr>
              <th className="th">Event</th><th className="th">Organizer</th><th className="th">Category</th><th className="th">Date</th><th className="th">Status</th><th className="th text-right">Actions</th>
            </tr></thead>
            <tbody className="divide-y divide-line">
              {data.events.map((e) => (
                <tr key={e.id}>
                  <td className={`td max-w-[260px] text-[17px] ${WRAP}`}>{e.title}</td>
                  <td className={`td text-ink-soft ${WRAP}`}>{e.organizer}</td>
                  <td className="td">{shortCat(e.category)}</td>
                  <td className="td text-ink-soft">{dateFmt(e.date)}</td>
                  <td className="td"><Badge tone={toneFor(e.status === "approved" ? "published" : e.status)}>{label(e.status)}</Badge></td>
                  <td className="td"><div className="flex justify-end gap-5">
                    {e.status === "pending" || e.status === "flagged"
                      ? <Link to="/admin/approval" className="text-brand">Review</Link>
                      : <><Link to={`/events/${e.id}`} className="text-brand">View</Link>
                        {e.status === "approved" && <button onClick={() => setSuspending(e)} className="text-bad">Suspend</button>}</>}
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </section>
      ))}
      {suspending && <NoteDialog title={`Suspend "${suspending.title}"`} label="Reason (shared with the organizer)" confirm="Suspend Listing" danger required={false}
        onCancel={() => setSuspending(null)}
        onSubmit={async (note) => { try { await API.post(`/admin/events/${suspending.id}/suspend`, { reason: note }); toast.show("Listing suspended"); setSuspending(null); void reload(); } catch (e) { toast.show(apiError(e, "Something went wrong")); } }} />}
      <Toast msg={toast.msg} />
    </div>
  );
}
