import { useState } from "react";
import jsPDF from "jspdf";
import { Badge, Empty, PageHeader } from "../../components/ui";
import { toneFor } from "../../components/ui/tone";
import { FilterChips, HeaderLink, LoadState, RowBtn, StatusPill, Toast, TBL, WRAP } from "../../components/admin";
import API, { apiError } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import { useToast } from "../../components/admin/helpers";
import { formatETB } from "../../lib/format";

interface Tx { id: string; reference: string; user: string; email: string; event: string; gateway: string; amount: number; fee: number; status: string; createdAt: string }
type Rail = "" | "Telebirr" | "CBE Birr" | "Card";

function downloadReceipt(t: Tx) {
  const doc = new jsPDF({ unit: "pt", format: "a5" });
  doc.setFillColor(79, 70, 229); doc.rect(0, 0, 420, 70, "F");
  doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(22); doc.text("MELA", 30, 44);
  doc.setFontSize(11); doc.setFont("helvetica", "normal"); doc.text("Payment Receipt", 330, 44);
  doc.setTextColor(17, 24, 39); doc.setFontSize(12);
  const rows: [string, string][] = [
    ["Reference", t.reference], ["Customer", t.user], ["Email", t.email || "-"], ["Event", t.event], ["Gateway", t.gateway],
    ["Date", new Date(t.createdAt).toLocaleString()], ["Platform fee", formatETB(t.fee)], ["Status", t.status.toUpperCase()],
  ];
  rows.forEach(([k, v], i) => { doc.setTextColor(107, 114, 128); doc.text(k, 30, 110 + i * 26); doc.setTextColor(17, 24, 39); doc.text(String(v), 150, 110 + i * 26); });
  doc.setFontSize(20); doc.setFont("helvetica", "bold"); doc.text(`Total ${formatETB(t.amount)}`, 30, 110 + rows.length * 26 + 30);
  doc.save(`receipt-${t.reference}.pdf`);
}

export default function Transactions() {
  const [rail, setRail] = useState<Rail>("");
  const { data, loading, error, reload } = useApi<Tx[]>("/admin/transactions", { gateway: rail });
  const toast = useToast();
  const { data: pay } = useApi<{ chapaConfigured: boolean }>("/payments/status");
  const verify = async (t: Tx) => {
    try { const { data: r } = await API.post(`/admin/transactions/${t.id}/verify`); toast.show(r.status === "settled" ? `${t.reference} settled` : r.status === "failed" ? `${t.reference} failed at Chapa` : `${t.reference} is still pending at Chapa`); void reload(); } catch (e) { toast.show(apiError(e, "Something went wrong")); }
  };
  return (
    <div>
      <PageHeader title="Transactions" subtitle="Chapa settlements (Telebirr, CBE Birr, cards) in Ethiopian Birr (ETB)."
        actions={<><HeaderLink to="/admin/reports">Financial Reports</HeaderLink><StatusPill tone={pay?.chapaConfigured ? "ok" : "warn"} dot>{pay == null ? "Checking gateway…" : pay.chapaConfigured ? "Chapa Connected" : "Chapa Not Configured"}</StatusPill></>} />
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6 sm:py-6 md:px-8 md:py-6">
          <div>
            <h2 className="font-display text-2xl font-semibold">Settlement Ledger (ETB)</h2>
            <p className="text-ink-soft">Filter by payment rail or inspect individual receipts.</p>
          </div>
          <FilterChips<Rail> value={rail} onChange={setRail} options={[{ id: "", label: "All Rails" }, { id: "Telebirr", label: "Telebirr" }, { id: "CBE Birr", label: "CBE Birr" }, { id: "Card", label: "Card" }]} />
        </div>
        <LoadState loading={loading} error={error} onRetry={reload} hasData={!!data} />
        {data && (data.length === 0 ? <div className="p-6"><Empty>No transactions found.</Empty></div> : (
          <div className="overflow-x-auto">
          <table className={TBL}>
            <thead className="border-y border-line bg-surface-alt"><tr>
              <th className="th px-4 sm:px-6 md:px-8">Transaction</th><th className="th">Event</th><th className="th">Gateway</th><th className="th">Amount</th><th className="th">Status</th><th className="th px-4 sm:px-6 md:px-8 text-right">Action</th>
            </tr></thead>
            <tbody className="divide-y divide-line">
              {data.map((t) => (
                <tr key={t.id}>
                  <td className="td px-4 font-mono sm:px-6 md:px-8">{t.reference} · {t.user}</td>
                  <td className={`td ${WRAP}`}>{t.event}</td>
                  <td className="td">{t.gateway}</td>
                  <td className="td">{formatETB(t.amount)}</td>
                  <td className="td"><Badge tone={toneFor(t.status)}>{t.status[0].toUpperCase() + t.status.slice(1)}</Badge></td>
                  <td className="td px-4 sm:px-6 md:px-8"><div className="flex justify-end">
                    {t.status === "pending" ? <RowBtn onClick={() => verify(t)}>Verify</RowBtn> : <RowBtn onClick={() => downloadReceipt(t)}>Receipt</RowBtn>}
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        ))}
      </section>
      <Toast msg={toast.msg} />
    </div>
  );
}
