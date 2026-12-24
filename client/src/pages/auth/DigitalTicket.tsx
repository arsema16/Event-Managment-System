import { useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CalendarPlus, Download } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { jsPDF } from "jspdf";
import { useAuth, homeFor } from "../../lib/authContext";
import { Logo } from "../../components/ui";
import { ErrorBox } from "../../components/public";
import { useApi } from "../../lib/useApi";
import { coverFor } from "../../lib/format";

interface Ticket {
  ticketCode: string; ticketType: string; quantity: number; status: string; attendeeName?: string | null;
  user: { name: string }; tier?: { name: string } | null;
  event: { title: string; date: string; endDate?: string | null; location: string; imageUrl?: string | null; id: string; gate: string; doorsOpen?: string | null; description: string };
}

const statusLabel = (s: string) => (s === "checked-in" ? "Checked In" : s === "confirmed" ? "Confirmed" : s[0].toUpperCase() + s.slice(1));
const ics = (t: Ticket) => {
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const start = new Date(t.event.date), end = t.event.endDate ? new Date(t.event.endDate) : new Date(+start + 3 * 3600000);
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//MELA//Ticket//EN", "BEGIN:VEVENT", `UID:${t.ticketCode}@mela`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(start)}`, `DTEND:${f(end)}`,
    `SUMMARY:${t.event.title}`, `LOCATION:${t.event.location.replace(/,/g, "\\,")}`, `DESCRIPTION:Ticket ${t.ticketCode} (${t.ticketType})`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
};

export default function DigitalTicket() {
  const { ticketCode } = useParams();
  const { user } = useAuth();
  const { data: t, loading, error, reload } = useApi<Ticket>(`/events/ticket/${ticketCode}`);
  const qrWrap = useRef<HTMLDivElement>(null);
  const back = user?.role === "attendee" ? "/attendee/tickets" : homeFor(user?.role);

  const download = () => {
    if (!t) return;
    const canvas = qrWrap.current?.querySelector("canvas");
    const pdf = new jsPDF({ unit: "pt", format: "a5" });
    pdf.setFontSize(10); pdf.setTextColor(79, 70, 229); pdf.text("MELA PASS", 40, 50);
    pdf.setFontSize(20); pdf.setTextColor(17, 24, 39); pdf.text(pdf.splitTextToSize(t.event.title, 330), 40, 80);
    pdf.setFontSize(11); pdf.setTextColor(75, 85, 99);
    const d = new Date(t.event.date);
    [`Attendee: ${t.attendeeName || t.user.name}`, `Ticket: ${t.ticketType}${t.quantity > 1 ? ` x${t.quantity}` : ""}`, `Date: ${d.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}`, `Venue: ${t.event.location}`, `Gate: ${t.event.gate}${t.event.doorsOpen ? ` - Doors ${t.event.doorsOpen}` : ""}`]
      .forEach((l, i) => pdf.text(l, 40, 150 + i * 20));
    if (canvas) pdf.addImage(canvas.toDataURL("image/png"), "PNG", 100, 270, 190, 190);
    pdf.setFont("courier", "bold"); pdf.setFontSize(13); pdf.setTextColor(17, 24, 39); pdf.text(t.ticketCode, 195, 485, { align: "center" });
    pdf.setFont("helvetica", "normal"); pdf.setFontSize(9); pdf.setTextColor(107, 114, 128); pdf.text("Present this QR code at the venue entrance for instant scan.", 195, 505, { align: "center" });
    pdf.save(`MELA-${t.ticketCode}.pdf`);
  };
  const calendar = () => {
    if (!t) return;
    const url = URL.createObjectURL(new Blob([ics(t)], { type: "text/calendar" }));
    const a = document.createElement("a"); a.href = url; a.download = `${t.event.title.replace(/\W+/g, "-")}.ics`; a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-surface-alt">
      <header className="border-b border-line bg-white">
        <div className="mx-auto grid h-auto min-h-[64px] max-w-[832px] grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-2 sm:h-[64px] sm:py-0">
          <Link to={back} className="inline-flex items-center gap-1.5 text-[13px] text-ink-soft hover:text-ink sm:gap-2 sm:text-[15px]"><ArrowLeft size={16} /><span className="hidden sm:inline">Back to My Tickets</span><span className="sm:hidden">Back</span></Link>
          <div className="flex justify-center"><Logo suffix="Pass" /></div>
          <div className="flex justify-end">{t && <span className={`rounded-full px-2.5 py-1 text-[12px] font-semibold sm:px-3.5 sm:py-1.5 sm:text-[13px] ${t.status === "cancelled" || t.status === "refunded" ? "bg-bad-soft text-bad" : "bg-ok-soft text-ok"}`}>{statusLabel(t.status)}</span>}</div>
        </div>
      </header>
      <main className="mx-auto max-w-[672px] px-4 pb-16 pt-6">
        {loading && <div className="h-[600px] animate-pulse rounded-[28px] bg-gray-100" />}
        {error && <ErrorBox msg={error} onRetry={reload} />}
        {t && (
          <article className="overflow-hidden rounded-[28px] border border-line bg-white shadow-pop">
            <div className="relative flex h-[160px] items-end bg-navy p-4 sm:h-[192px] sm:p-6">
              <img src={coverFor(t.event.id, t.event.imageUrl)} alt="" className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0b0d14] via-[#0b0d14]/60 to-[#0b0d14]/30" />
              <div className="relative">
                <span className="inline-block rounded-full bg-[#eef0ff] px-3 py-1 text-[12px] font-semibold text-[#2b1fa8] sm:text-[13px]">{t.ticketType}{t.quantity > 1 ? ` × ${t.quantity}` : ""}</span>
                <h1 className="mt-2 font-display text-[20px] font-bold leading-tight text-white sm:text-[24px]">{t.event.title}</h1>
              </div>
            </div>
            <div className="grid gap-x-6 gap-y-4 px-4 pb-6 pt-5 sm:grid-cols-3 sm:gap-y-6 sm:px-6 sm:pb-8 sm:pt-6">
              <div><div className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Attendee</div><div className="mt-1.5 font-display text-[16px] font-semibold text-ink sm:text-[18px]">{t.attendeeName || t.user.name}</div></div>
              <div><div className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Date &amp; Time</div><div className="mt-1.5 font-display text-[16px] font-semibold text-ink sm:text-[18px]">{new Date(t.event.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · {new Date(t.event.date).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</div></div>
              <div><div className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Ticket ID</div><div className="mt-2 font-mono text-[13px] text-brand sm:text-[15px]">{t.ticketCode}</div></div>
              <div className="sm:col-span-2"><div className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Venue</div><div className="mt-1.5 text-[14px] text-ink sm:text-[15px]">{t.event.location}</div></div>
              <div><div className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Entry Gate</div><div className="mt-1.5 text-[14px] text-ink sm:text-[15px]">{t.event.gate}{t.event.doorsOpen ? ` · Doors ${t.event.doorsOpen}` : ""}</div></div>
            </div>
            <div className="relative border-t-2 border-dashed border-gray-200">
              <i className="absolute -left-2.5 -top-2.5 h-5 w-5 rounded-full border border-line bg-surface-alt" /><i className="absolute -right-2.5 -top-2.5 h-5 w-5 rounded-full border border-line bg-surface-alt" />
            </div>
            {t.status === "pending" || t.status === "cancelled" ? (
              <div className="px-4 pb-6 pt-8 text-center sm:px-6 sm:pb-8 sm:pt-9">
                <div className="mx-auto grid h-[180px] w-[180px] place-items-center rounded-[22px] border border-dashed border-line bg-surface-alt text-[14px] font-semibold text-ink-soft sm:h-[210px] sm:w-[210px] sm:text-[15px]">{t.status === "pending" ? "Payment pending" : "Order cancelled"}</div>
                <p className="mt-4 text-[13px] text-ink-soft sm:text-[14px]">{t.status === "pending" ? "Your QR code appears here as soon as Chapa confirms your payment." : "This order was not paid, so no ticket was issued."}</p>
                {t.status === "pending" && <Link to={`/payment-confirmation/${t.ticketCode}?ref=`} className="mt-5 inline-block rounded-xl bg-brand px-6 py-3 text-[14px] font-semibold text-white hover:bg-brand-dark sm:text-[15px]">Check payment status</Link>}
              </div>
            ) : (
            <div className="px-4 pb-6 pt-8 text-center sm:px-6 sm:pb-8 sm:pt-9">
              <div ref={qrWrap} className="mx-auto grid h-[180px] w-[180px] place-items-center rounded-[22px] border border-line bg-white sm:h-[210px] sm:w-[210px]">
                <QRCodeCanvas value={t.ticketCode} size={140} fgColor="#111827" level="M" />
              </div>
              <div className="mt-4 font-mono text-[13px] font-semibold tracking-wide text-ink sm:text-[14px]">{t.ticketCode}</div>
              <p className="mt-1 text-[13px] text-ink-soft sm:text-[14px]">Present this QR code at the venue entrance for instant scan.</p>
              <div className="mt-6 grid grid-cols-1 gap-3 sm:mt-7 sm:grid-cols-2">
                <button onClick={download} className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand py-3 text-[14px] font-semibold text-white hover:bg-brand-dark sm:text-[15px]"><Download size={16} />Download Ticket</button>
                <button onClick={calendar} className="inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface-alt py-3 text-[14px] font-semibold text-ink hover:bg-gray-100 sm:text-[15px]"><CalendarPlus size={16} />Add to Calendar</button>
              </div>
            </div>
            )}
          </article>
        )}
      </main>
    </div>
  );
}
