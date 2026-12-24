import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Empty, PageHeader, Pills } from "../../components/ui";
import { toneFor } from "../../components/ui/tone";
import { HeaderLink, LoadState, NoteDialog, StatusPill, Toast } from "../../components/admin";
import API, { apiError } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import { useToast, statusLabel } from "../../components/admin/helpers";
import { coverFor, formatETB } from "../../lib/format";

interface Ev { id: string; title: string; organizer: string; date: string; capacity: number; price: number; status: string; imageUrl: string | null; flagReason: string | null; adminNote: string | null }
interface Data { counts: { all: number; pending: number; flagged: number; approved: number; changes: number }; events: Ev[] }
type Tab = "all" | "pending" | "flagged" | "approved";
type Dlg = { ev: Ev; kind: "changes" | "suspend" | "permit" } | null;
const outline = "rounded-xl border border-line bg-white px-5 py-2.5 text-[15px] font-medium text-ink hover:bg-surface-alt";
const day = (d: string) => new Date(d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

export default function EventApproval() {
  const { data, loading, error, reload } = useApi<Data>("/admin/approvals");
  const [tab, setTab] = useState<Tab>("all");
  const [dlg, setDlg] = useState<Dlg>(null);
  const [preview, setPreview] = useState<Ev | null>(null);
  const toast = useToast();
  const run = async (url: string, ok: string, body?: object) => {
    try { await API.post(url, body); toast.show(ok); setDlg(null); void reload(); } catch (e) { toast.show(apiError(e, "Something went wrong")); }
  };
  const c = data?.counts;
  const tabs = [
    { id: "all" as Tab, label: `All Submissions (${c ? c.all : 0})` },
    { id: "pending" as Tab, label: `Pending Review (${c?.pending ?? 0})` },
    { id: "flagged" as Tab, label: `Flagged (${c?.flagged ?? 0})` },
    { id: "approved" as Tab, label: `Approved (${c?.approved ?? 0})` },
  ];
  const list = (data?.events ?? []).filter((e) => tab === "all" || (tab === "pending" ? e.status === "pending" || e.status === "changes_requested" : e.status === tab));
  return (
    <div>
      <PageHeader title="Event Approval Queue" subtitle="Review new event submissions, verify venue permits, and resolve flagged listings."
        actions={<><HeaderLink to="/events">Live Catalog</HeaderLink><StatusPill tone="warn">{c?.pending ?? 0} Pending Review</StatusPill></>} />
      <div className="mb-8"><Pills options={tabs} value={tab} onChange={setTab} /></div>
      <LoadState loading={loading} error={error} onRetry={reload} hasData={!!data} />
      {data && (list.length === 0 ? <Empty>Nothing in this queue.</Empty> : (
        <div className="space-y-5">
          {list.map((e) => (
            <div key={e.id} className="card flex flex-wrap items-start gap-4 p-4 sm:items-center sm:gap-6 sm:p-6">
              <img src={coverFor(e.id, e.imageUrl)} alt="" className="h-16 w-24 shrink-0 rounded-xl object-cover sm:h-[70px] sm:w-[105px]" />
              <div className="min-w-0 flex-1">
                <Badge tone={toneFor(e.status)}>{statusLabel(e.status)}</Badge>
                <h3 className="mt-1 font-display text-2xl font-semibold leading-tight">{e.title}</h3>
                <p className="text-[15px] text-ink-soft">
                  {e.organizer}
                  {e.status === "flagged" ? ` · Capacity: ${e.capacity.toLocaleString()} · ${e.flagReason || "Flagged for review"}` : ` · ${day(e.date)} · Capacity: ${e.capacity.toLocaleString()} · Price: ${formatETB(e.price)}`}
                </p>
                {e.status === "changes_requested" && e.adminNote && (
                  <div className="mt-2 flex items-start gap-2 rounded-xl border border-warn bg-warn-soft px-3 py-2 text-sm text-warn">
                    <span className="mt-0.5 shrink-0 font-bold">!</span>
                    <span><span className="font-semibold">Change request:</span> {e.adminNote}</span>
                  </div>
                )}
              </div>
              <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:gap-2.5">
                {(e.status === "pending" || e.status === "changes_requested") && <>
                  <button className={outline} onClick={() => setPreview(e)}>Preview</button>
                  <button className="rounded-xl bg-brand px-5 py-2.5 text-[15px] font-medium text-white hover:bg-brand-dark" onClick={() => run(`/admin/events/${e.id}/approve`, "Event approved")}>Approve Event</button>
                  <button className={outline} onClick={() => setDlg({ ev: e, kind: "changes" })}>Request Changes</button></>}
                {e.status === "flagged" && <>
                  <button className="rounded-xl bg-bad px-5 py-2.5 text-[15px] font-medium text-white hover:opacity-90" onClick={() => setDlg({ ev: e, kind: "suspend" })}>Suspend Listing</button>
                  <button className={outline} onClick={() => setDlg({ ev: e, kind: "permit" })}>Request Permit</button></>}
                {e.status === "approved" && <Link to={`/events/${e.id}`} className={outline}>View Public Page</Link>}
              </div>
            </div>
          ))}
        </div>
      ))}
      {dlg?.kind === "changes" && <NoteDialog title={`Request changes: ${dlg.ev.title}`} label="What should the organizer change?" confirm="Send Request" onCancel={() => setDlg(null)} onSubmit={(note) => run(`/admin/events/${dlg.ev.id}/request-changes`, "Change request sent", { note })} />}
      {dlg?.kind === "suspend" && <NoteDialog title={`Suspend: ${dlg.ev.title}`} label="Reason" confirm="Suspend Listing" danger onCancel={() => setDlg(null)} onSubmit={(note) => run(`/admin/events/${dlg.ev.id}/suspend`, "Listing suspended", { reason: note })} />}
      {dlg?.kind === "permit" && <NoteDialog title={`Request permit: ${dlg.ev.title}`} label="Note to organizer (optional)" confirm="Request Permit" required={false} onCancel={() => setDlg(null)} onSubmit={(note) => run(`/admin/events/${dlg.ev.id}/request-permit`, "Permit requested", { note })} />}
      {preview && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setPreview(null)}>
          <div className="card w-full max-w-lg overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <img src={coverFor(preview.id, preview.imageUrl)} alt="" className="h-52 w-full object-cover" />
            <div className="p-6">
              <h3 className="font-display text-2xl font-bold">{preview.title}</h3>
              <p className="mt-1 text-ink-soft">{preview.organizer} · {day(preview.date)}</p>
              <p className="mt-3 text-sm">Capacity {preview.capacity.toLocaleString()} · From {formatETB(preview.price)}</p>
              <div className="mt-5 flex justify-end"><button className={outline} onClick={() => setPreview(null)}>Close</button></div>
            </div>
          </div>
        </div>
      )}
      <Toast msg={toast.msg} />
    </div>
  );
}
