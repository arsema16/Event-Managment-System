import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search } from "lucide-react";
import API, { apiError } from "../../lib/api";
import { Badge, Button, Empty, PageHeader, Pills, Stat } from "../../components/ui";
import { toneFor } from "../../components/ui/tone";
import { coverFor, formatETB, formatDayTime } from "../../lib/format";
import { ErrorBox, Spinner, Toast } from "../../components/organizer/shared";
import { statusLabel, useOrgEvents } from "../../components/organizer/helpers";

type Tab = "all" | "published" | "drafts" | "other";

export default function MyEvents() {
  const { events, counts, activeSold, activeCapacity, loading, error, reload } = useOrgEvents();
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [busy, setBusy] = useState("");

  const published = counts.approved || 0, drafts = counts.draft || 0;
  const other = (counts.all || 0) - published - drafts;
  const shown = useMemo(() => events.filter((e) => {
    if (tab === "published" && e.status !== "approved") return false;
    if (tab === "drafts" && e.status !== "draft") return false;
    if (tab === "other" && ["approved", "draft"].includes(e.status)) return false;
    const t = q.trim().toLowerCase();
    return !t || e.title.toLowerCase().includes(t) || e.location.toLowerCase().includes(t) || e.city.toLowerCase().includes(t);
  }), [events, tab, q]);

  const publish = async (id: string) => {
    setBusy(id); setMsg(null);
    try { const { data } = await API.put(`/organizer/events/${id}`, { publish: true }); setMsg({ tone: "ok", text: data.message }); await reload(); }
    catch (e) { setMsg({ tone: "bad", text: apiError(e) }); }
    finally { setBusy(""); }
  };

  const options: { id: Tab; label: string }[] = [{ id: "all", label: `All (${counts.all || 0})` }, { id: "published", label: `Published (${published})` }, { id: "drafts", label: `Drafts (${drafts})` }];
  if (other > 0) options.push({ id: "other", label: `Other (${other})` });

  return (
    <>
      <PageHeader title="My Events" subtitle="Manage published listings, drafts, ticket capacities, and live gate check-in." actions={<>
        <Link to="/"><Button variant="ghost" size="sm" className="!py-3">Public Site</Button></Link>
        <Link to="/organizer/events/new"><Button size="sm" className="!py-3"><Plus size={18} />Create Event</Button></Link>
      </>} />
      {error && <ErrorBox onRetry={reload}>{error}</ErrorBox>}
      {msg && <Toast tone={msg.tone}>{msg.text}</Toast>}
      {loading ? <Spinner /> : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <Stat label="Published Events" value={published} hint="Live on MELA Discovery" hintTone="ok" />
            <Stat label="Drafts in Progress" value={drafts} hint="Ready for review & launch" />
            <Stat label="Active Capacity Sold" value={`${activeCapacity ? Math.round((activeSold / activeCapacity) * 1000) / 10 : 0}%`} hint={`${activeSold.toLocaleString("en-US")} / ${activeCapacity.toLocaleString("en-US")} total seats`} />
          </div>
          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <Pills options={options} value={tab} onChange={setTab} />
            <div className="relative w-full sm:w-[380px]"><Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search events or venues..." className="field !bg-white pl-11" /></div>
          </div>
          <div className="mt-6 space-y-5">
            {shown.length === 0 && <Empty>{events.length === 0 ? <>You have no events yet. <Link to="/organizer/events/new" className="font-semibold text-brand">Create your first event</Link></> : "No events match your filters."}</Empty>}
            {shown.map((e) => {
              const draft = e.status === "draft";
              return (
                <div key={e.id} className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-6">
                  <img src={coverFor(e.id, e.imageUrl)} alt="" className="h-[160px] w-full rounded-xl object-cover sm:h-[78px] sm:w-[110px] sm:shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={toneFor(statusLabel(e.status))} className="!px-3 !py-0.5">{statusLabel(e.status)}</Badge>
                      <span className="font-mono text-sm text-ink-soft">{formatDayTime(e.date)}</span>
                      <span className="text-sm text-ink-soft">· {e.location}{e.city && !e.location.includes(e.city) ? `, ${e.city}` : ""}</span>
                    </div>
                    <h3 className="mt-1.5 truncate text-lg font-semibold text-ink sm:text-[22px]">{e.title}</h3>
                    <div className="mt-1 text-sm text-ink-soft">
                      {draft ? `${e.sold} / ${e.capacity} capacity · ${e.tiersCount} ticket tiers configured` : <>{e.sold} / {e.capacity} tickets sold · <b className="font-semibold text-ink">{formatETB(e.revenue)}</b> gross</>}
                    </div>
                    {e.status === "changes_requested" && e.adminNote && (
                      <div className="mt-2 flex items-start gap-2 rounded-xl border border-warn bg-warn-soft px-3 py-2 text-sm text-warn">
                        <span className="mt-0.5 shrink-0 font-bold">!</span>
                        <span><span className="font-semibold">Admin note:</span> {e.adminNote}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap shrink-0 gap-2.5">
                    {draft ? (<>
                      <Link to={`/organizer/events/${e.id}/edit`}><Button variant="ghost" size="sm">Edit Draft</Button></Link>
                      <Button size="sm" disabled={busy === e.id} onClick={() => publish(e.id)}>{busy === e.id ? "Publishing…" : "Publish Now"}</Button>
                    </>) : (<>
                      {e.status === "approved" ? <Link to={`/events/${e.id}`}><Button variant="ghost" size="sm">Public Page</Button></Link> : <Link to={`/organizer/events/${e.id}/edit`}><Button variant={e.status === "changes_requested" ? "primary" : "ghost"} size="sm">{e.status === "changes_requested" ? "Update & Resubmit" : "Edit"}</Button></Link>}
                      <Link to={`/organizer/scanner?event=${e.id}`}><Button variant="ghost" size="sm">Gate Scanner</Button></Link>
                      <Link to={`/organizer/tickets?event=${e.id}`}><Button variant="soft" size="sm">Manage Tickets</Button></Link>
                    </>)}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
