import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge, Empty, PageHeader } from "../../components/ui";
import { FilterChips, HeaderLink, Kpi, LoadState, RowBtn, StatusPill, Toast, TBL } from "../../components/admin";
import API, { apiError } from "../../lib/api";
import { compactETB, useToast } from "../../components/admin/helpers";
import { useApi } from "../../lib/useApi";
import { formatETB } from "../../lib/format";

interface O { id: string; displayName: string; orgTin: string | null; orgCity: string | null; payoutMethod: string | null; kycStatus: string; events: number; gmv: number }
interface Data { kpis: { verified: number; pending: number; totalPayouts: number; feePercent: number }; organizers: O[] }
type F = "" | "pending" | "verified";

export default function OrganizerManagement() {
  const [f, setF] = useState<F>("");
  const { data, loading, error, reload } = useApi<Data>("/admin/organizers", { kyc: f });
  const nav = useNavigate();
  const toast = useToast();
  const [busy, setBusy] = useState("");
  const verify = async (o: O) => {
    setBusy(o.id);
    try { await API.post(`/admin/organizers/${o.id}/verify-kyc`); toast.show(`${o.displayName} verified`); void reload(); }
    catch (e) { toast.show(apiError(e, "Something went wrong")); } finally { setBusy(""); }
  };
  const k = data?.kpis;
  return (
    <div>
      <PageHeader title="Organizer Management" subtitle="Verify business KYC documents, Telebirr merchant IDs, and CBE Birr payout accounts."
        actions={<><HeaderLink to="/organizer">Organizer Studio</HeaderLink><StatusPill tone="warn">{k?.pending ?? 0} Pending KYC</StatusPill></>} />
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3">
          <Kpi label="Verified Organizers" value={(k?.verified ?? 0).toLocaleString()} hint="Payouts enabled" hintClass="text-ok" />
          <Kpi label="Pending KYC Review" value={k?.pending ?? 0} valueClass="text-warn" hint="Awaiting verification" />
          <Kpi label="Total Organizer Payouts" value={compactETB(k?.totalPayouts ?? 0)} hint={`${100 - (k?.feePercent ?? 5)}% net after ${k?.feePercent ?? 5}% fee`} />
        </div>
        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6 sm:py-6 md:px-8 md:py-6">
            <div>
              <h2 className="font-display text-2xl font-semibold">Organizer Directory &amp; KYC Queue</h2>
              <p className="text-ink-soft">Click Verify KYC to unlock live ticket payouts for pending hosts.</p>
            </div>
            <FilterChips<F> value={f} onChange={setF} options={[{ id: "", label: "All" }, { id: "pending", label: "Pending KYC" }, { id: "verified", label: "Verified" }]} />
          </div>
          <LoadState loading={loading} error={error} onRetry={reload} hasData={!!data} />
          {data && (data.organizers.length === 0 ? <div className="p-6"><Empty>No organizers found.</Empty></div> : (
            <div className="overflow-x-auto">
            <table className={TBL}>
              <thead className="border-y border-line bg-surface-alt"><tr>
                <th className="th px-4 sm:px-6 md:px-8">Organizer</th><th className="th">Payout Method</th><th className="th">Events</th><th className="th">GMV (ETB)</th><th className="th">KYC Status</th><th className="th px-4 sm:px-6 md:px-8 text-right">Action</th>
              </tr></thead>
              <tbody className="divide-y divide-line">
                {data.organizers.map((o) => (
                  <tr key={o.id}>
                    <td className="td px-4 sm:px-6 md:px-8"><div className="font-medium">{o.displayName}</div><div className="text-ink-soft">{o.orgTin ? `TIN #${o.orgTin}` : "TIN not provided"}{o.orgCity ? ` · ${o.orgCity}` : ""}</div></td>
                    <td className="td">{o.payoutMethod || "Not set"}</td>
                    <td className="td">{o.events}</td>
                    <td className="td">{formatETB(o.gmv)}</td>
                    <td className="td"><Badge tone={o.kycStatus === "verified" ? "ok" : "warn"}>{o.kycStatus === "verified" ? "Verified" : "Pending KYC"}</Badge></td>
                    <td className="td px-4 sm:px-6 md:px-8"><div className="flex justify-end">
                      {o.kycStatus === "verified"
                        ? <RowBtn onClick={() => nav(`/organizers/${o.id}`)}>View Studio</RowBtn>
                        : <RowBtn variant="primary" disabled={busy === o.id} onClick={() => verify(o)}>Verify KYC</RowBtn>}
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          ))}
        </section>
      </div>
      <Toast msg={toast.msg} />
    </div>
  );
}
