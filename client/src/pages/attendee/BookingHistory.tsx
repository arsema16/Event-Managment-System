import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, Search, X } from "lucide-react";
import { AttendeeHeader, State } from "../../components/attendee";
import { useApi } from "../../lib/useApi";

interface Booking {
  id: string; bookingRef: string; ticketCode: string; eventId: string; eventTitle: string; eventDate: string; createdAt: string;
  quantity: number; tier: string; amount: number; fee: number; status: string; reference: string | null; gateway: string; checkoutUrl?: string | null;
}
const STATUS: Record<string, { label: string; cls: string }> = {
  paid: { label: "Paid", cls: "bg-ok-soft text-ok" }, refunded: { label: "Refunded", cls: "bg-warn-soft text-warn" },
  failed: { label: "Failed", cls: "bg-bad-soft text-bad" }, pending: { label: "Pending payment", cls: "bg-warn-soft text-warn" },
  cancelled: { label: "Cancelled", cls: "bg-bad-soft text-bad" },
};
const money = (n: number) => `ETB ${Math.round(n).toLocaleString("en-US")}`;
const day = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });

export default function BookingHistory() {
  const [q, setQ] = useState(""); const [dq, setDq] = useState(""); const [status, setStatus] = useState("all");
  const [sel, setSel] = useState<Booking | null>(null);
  useEffect(() => { const t = setTimeout(() => setDq(q), 250); return () => clearTimeout(t); }, [q]);
  const { data, loading, error } = useApi<{ bookings: Booking[] }>(`/attendee/history?status=${status}&q=${encodeURIComponent(dq)}`);
  const rows = data?.bookings ?? [];
  return (
    <>
      <AttendeeHeader title="Booking History" subtitle="Review past purchases, ETB receipts, and payment statuses." cta={{ to: "/events", label: "Book New Event" }} />
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="relative w-full max-w-full sm:max-w-[448px]">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by booking ID or event name..." className="h-[45px] w-full rounded-xl border border-line bg-white pl-11 pr-4 text-[15px] outline-none placeholder:text-ink-soft focus:border-brand" />
        </div>
        <div className="relative">
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-[40px] appearance-none rounded-xl border border-line bg-white pl-4 pr-10 text-[15px] font-medium outline-none focus:border-brand">
            <option value="all">All Payments</option><option value="paid">Paid</option><option value="refunded">Refunded</option>
            <option value="pending">Pending</option><option value="failed">Failed</option><option value="cancelled">Cancelled</option>
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
        </div>
      </div>
      <State loading={loading} error={error}>
        <div className="card overflow-hidden rounded-[20px]">
          <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-surface-alt"><tr>
              {["Booking Ref", "Event", "Purchase Date", "Qty", "Amount Paid", "Status", "Actions"].map((h, i) => (
                <th key={h} className={`th !px-4 first:!pl-4 ${i === 6 ? "!text-right" : ""}`}>{h}</th>))}
            </tr></thead>
            <tbody>
              {rows.map((b) => {
                const s = STATUS[b.status] ?? STATUS.paid;
                return (
                  <tr key={b.id} className="border-t border-line">
                    <td className="td !px-4 whitespace-nowrap font-mono text-[14px]">{b.bookingRef}</td>
                    <td className="td !px-4 text-[16px] font-medium">{b.eventTitle}</td>
                    <td className="td !px-4 whitespace-nowrap text-[16px] text-ink-soft">{day(b.createdAt)}</td>
                    <td className="td !px-4 whitespace-nowrap text-[16px]">{b.quantity} × {b.tier.split(" ")[0]}</td>
                    <td className="td !px-4 whitespace-nowrap font-mono text-[14px]">{money(b.amount)}</td>
                    <td className="td !px-4"><span className={`rounded-full px-3 py-1 text-[14px] font-medium ${s.cls}`}>{s.label}</span></td>
                    <td className="td !px-4 text-right">
                      <button onClick={() => setSel(b)} className="block w-full text-right text-[15px] font-medium text-brand hover:underline">Details</button>
                      {b.status === "pending" && b.checkoutUrl && <a href={b.checkoutUrl} className="block text-[15px] font-medium text-ok hover:underline">Complete payment</a>}
                      {b.status === "paid" && <Link to={`/tickets/${b.ticketCode}`} className="block text-[15px] text-ink-soft hover:text-ink">Ticket</Link>}
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && <tr><td colSpan={7} className="py-12 text-center text-ink-muted">No bookings match your search.</td></tr>}
            </tbody>
          </table>
          </div>
        </div>
      </State>
      {sel && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setSel(null)}>
          <div className="card w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div><div className="font-mono text-sm text-ink-soft">{sel.bookingRef}</div><h3 className="font-display text-xl font-semibold">{sel.eventTitle}</h3></div>
              <button aria-label="Close" onClick={() => setSel(null)}><X size={20} /></button>
            </div>
            <dl className="mt-5 space-y-3 text-[15px]">
              {([["Purchased", day(sel.createdAt)], ["Tickets", `${sel.quantity} × ${sel.tier}`], ["Payment method", sel.gateway],
                ["Transaction", sel.reference ?? "-"], ["Fees", money(sel.fee)], ["Total", money(sel.amount)], ["Status", (STATUS[sel.status] ?? STATUS.paid).label]] as [string, string][]).map(([k, v]) => (
                <div key={k} className="flex justify-between border-b border-line pb-2"><dt className="text-ink-soft">{k}</dt><dd className="font-medium">{v}</dd></div>))}
            </dl>
          </div>
        </div>
      )}
    </>
  );
}
