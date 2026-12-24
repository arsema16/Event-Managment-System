import { useState } from "react";
import { Link } from "react-router-dom";
import { PageHeader } from "../../components/ui";
import { Kpi, LoadState } from "../../components/admin";
import { compactETB } from "../../components/admin/helpers";
import { useApi } from "../../lib/useApi";
import { exportToExcel, exportToPDF, type ReportRow } from "../../lib/reportExport";

interface Data {
  kpis: { gmv: number; fees: number; feePercent: number; growthPct: number | null; qrVerification: number };
  byCategory: { label: string; revenue: number; pct: number }[];
  events: ReportRow[];
}
const BAR = ["bg-brand", "bg-[#6C63F0]", "bg-ok"];

export default function ReportsAnalytics() {
  const { data, loading, error, reload } = useApi<Data>("/admin/reports");
  const [menu, setMenu] = useState(false);
  const exp = (kind: "pdf" | "xlsx") => { if (!data) return; setMenu(false); (kind === "pdf" ? exportToPDF : exportToExcel)(data.events, {}); };
  const k = data?.kpis;
  return (
    <div>
      <PageHeader title="Reports & Analytics" subtitle="Platform-wide ETB revenue, net fees, and QR gate verification metrics."
        actions={<>
          <Link to="/admin/transactions" className="rounded-xl border border-line bg-white px-5 py-2.5 text-[15px] font-medium shadow-card hover:bg-surface-alt">View Ledger</Link>
          <div className="relative">
            <button disabled={!data} onClick={() => setMenu(!menu)} className="rounded-xl bg-brand px-5 py-2.5 text-[15px] font-medium text-white hover:bg-brand-dark disabled:opacity-50">Generate Report</button>
            {menu && <div className="absolute right-0 z-10 mt-2 w-44 overflow-hidden rounded-xl border border-line bg-white shadow-pop">
              <button onClick={() => exp("pdf")} className="block w-full px-4 py-2.5 text-left text-sm hover:bg-surface-alt">Download PDF</button>
              <button onClick={() => exp("xlsx")} className="block w-full px-4 py-2.5 text-left text-sm hover:bg-surface-alt">Download Excel</button>
            </div>}
          </div>
        </>} />
      <LoadState loading={loading} error={error} onRetry={reload} hasData={!!data} />
      {data && k && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3">
            <Kpi label="Monthly GMV" value={compactETB(k.gmv)} hint={k.growthPct === null ? "No prior month yet" : `${k.growthPct >= 0 ? "+" : ""}${k.growthPct}% vs last month`} hintClass="text-ok" />
            <Kpi label={`Net Platform Fee (${k.feePercent}%)`} value={compactETB(k.fees)} valueClass="text-[#6C63F0]" hint="Settled in ETB" />
            <Kpi label="QR Gate Verification" value={`${k.qrVerification}%`} valueClass="text-ok" hint={`${Math.round((100 - k.qrVerification) * 10) / 10}% not yet scanned`} />
          </div>
          <section className="card px-4 py-6 sm:px-6 sm:py-7 md:px-8 md:py-8">
            <h2 className="font-display text-2xl font-semibold">Revenue by Event Category (ETB)</h2>
            {data.byCategory.length === 0 && <p className="mt-4 text-ink-muted">No settled revenue yet.</p>}
            <div className="mt-4 space-y-4">
              {data.byCategory.map((c, i) => (
                <div key={c.label}>
                  <div className="flex justify-between text-sm sm:text-[17px]"><span>{c.label}</span><span>{compactETB(c.revenue)} ({c.pct}%)</span></div>
                  <div className="mt-1.5 h-2 rounded-full bg-surface-alt"><div className={`h-2 rounded-full ${BAR[i % 3]}`} style={{ width: `${Math.max(c.pct, 1)}%` }} /></div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
