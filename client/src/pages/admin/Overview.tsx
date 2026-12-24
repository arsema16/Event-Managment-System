import { Link, useNavigate } from "react-router-dom";
import { Badge, PageHeader } from "../../components/ui";
import { statusLabel } from "../../components/admin/helpers";
import { toneFor } from "../../components/ui/tone";
import { HeaderLink, Kpi, LoadState, RowBtn, StatusPill, Toast, TBL } from "../../components/admin";
import API, { apiError } from "../../lib/api";
import { compactETB, useToast } from "../../components/admin/helpers";
import { useApi } from "../../lib/useApi";
import { formatETB } from "../../lib/format";

interface Ev { id: string; title: string; organizer: string; capacity: number; status: string }
interface Tx { id: string; reference: string; user: string; event: string; gateway: string; amount: number; status: string }
interface Data {
  gmv: number; growthPct: number | null; verifiedOrganizers: number; pendingKyc: number; activeAttendees: number; pendingApprovals: number;
  checkInRate: number; moderation: Ev[]; recentTransactions: Tx[];
}

export default function Overview() {
  const { data, loading, error, reload } = useApi<Data>("/admin/overview");
  const nav = useNavigate();
  const toast = useToast();
  const act = async (url: string, ok: string, body?: object) => {
    try { await API.post(url, body); toast.show(ok); void reload(); } catch (e) { toast.show(apiError(e, "Something went wrong")); }
  };
  return (
    <div>
      <PageHeader title="Platform Overview" subtitle="Monitor marketplace volume, organizer verification, and event moderation."
        actions={<><HeaderLink to="/">Public Site</HeaderLink><StatusPill tone="ok" dot>Gateway Healthy</StatusPill></>} />
      <LoadState loading={loading} error={error} onRetry={reload} hasData={!!data} />
      {data && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Gross Ticket Volume" value={compactETB(data.gmv)} hint={data.growthPct === null ? "No prior month yet" : `${data.growthPct >= 0 ? "+" : ""}${data.growthPct}% MoM`} hintClass="text-ok" />
            <Kpi label="Verified Organizers" value={data.verifiedOrganizers.toLocaleString()} hint={`${data.pendingKyc} pending KYC`} />
            <Kpi label="Active Attendees" value={data.activeAttendees.toLocaleString()} hint={`${data.checkInRate}% QR delivery`} hintClass="text-ok" />
            <Kpi label="Pending Approvals" value={data.pendingApprovals} valueClass="text-warn" hint="Awaiting moderator review" />
          </div>

          <section className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-5 sm:px-6 md:px-8 md:py-7">
              <h2 className="font-display text-xl font-semibold sm:text-2xl md:text-[26px]">Event Approval &amp; Moderation</h2>
              <Link to="/admin/approval" className="font-medium text-brand">Open Full Queue</Link>
            </div>
            <div className="overflow-x-auto">
            <table className={TBL}>
              <thead className="border-y border-line bg-surface-alt"><tr>
                <th className="th px-4 sm:px-6 md:px-8">Event</th><th className="th">Organizer</th><th className="th">Capacity</th><th className="th">Status</th><th className="th px-4 sm:px-6 md:px-8 text-right">Actions</th>
              </tr></thead>
              <tbody className="divide-y divide-line">
                {data.moderation.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-ink-muted sm:px-8">Nothing awaiting moderation.</td></tr>}
                {data.moderation.map((e) => (
                  <tr key={e.id}>
                    <td className="td px-4 font-medium sm:px-6 md:px-8">{e.title}</td>
                    <td className="td text-ink-soft">{e.organizer}</td>
                    <td className="td">{e.capacity.toLocaleString()}</td>
                    <td className="td"><Badge tone={toneFor(e.status)}>{statusLabel(e.status)}</Badge></td>
                    <td className="td px-4 sm:px-6 md:px-8"><div className="flex justify-end gap-2">
                      {e.status === "pending" && <><RowBtn variant="primary" className="rounded-full" onClick={() => act(`/admin/events/${e.id}/approve`, "Event approved")}>Approve</RowBtn><RowBtn className="rounded-full" onClick={() => nav("/admin/approval")}>Review</RowBtn></>}
                      {e.status === "approved" && <RowBtn className="rounded-full" onClick={() => nav("/admin/events")}>Inspect</RowBtn>}
                      {e.status === "flagged" && <RowBtn variant="danger" className="rounded-full" onClick={() => act(`/admin/events/${e.id}/suspend`, "Listing suspended", { reason: "Suspended from overview" })}>Suspend</RowBtn>}
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </section>

          <section className="card px-4 py-5 sm:px-6 sm:py-6 md:px-8 md:py-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-semibold sm:text-2xl md:text-[26px]">Recent Platform Transactions</h2>
              <Link to="/admin/transactions" className="font-medium text-brand">All Transactions</Link>
            </div>
            <div className="mt-4 divide-y divide-line">
              {data.recentTransactions.length === 0 && <div className="py-6 text-ink-muted">No transactions yet.</div>}
              {data.recentTransactions.map((t) => (
                <div key={t.id} className="flex flex-wrap items-start justify-between gap-2 py-4 sm:items-center">
                  <div>
                    <div className="font-mono text-[15px] text-ink">{t.reference} · {t.user}</div>
                    <div className="text-[15px] text-ink-soft">{t.event} · {t.gateway}</div>
                  </div>
                  <div className={`font-mono text-[15px] ${t.status === "settled" ? "text-ok" : "text-warn"}`}>{formatETB(t.amount)} · {t.status[0].toUpperCase() + t.status.slice(1)}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
      <Toast msg={toast.msg} />
    </div>
  );
}
