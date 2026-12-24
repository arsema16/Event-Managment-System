import { useEffect, useState } from "react";
import { AlarmClock, Ban, BadgeCheck, CalendarX, CheckCheck, Megaphone, QrCode, Ticket, Trash2, TrendingUp, WalletCards, type LucideIcon } from "lucide-react";
import { State } from "../../components/attendee";
import { timeAgo } from "../../components/attendee/helpers";
import { useApi } from "../../lib/useApi";
import API from "../../lib/api";

interface N { id: string; title: string; message: string; read: boolean; type: string; createdAt: string }
interface Resp { notifications: N[]; counts: { all: number; unread: number; tickets: number; events: number; organizer: number } }
type G = "all" | "tickets" | "events" | "organizer";

const LABEL: Record<string, string> = { ticket: "Ticket", payment: "Payment", event: "Event", moderation: "Moderation", reminder: "Reminder", checkin: "Check-in", sales: "Sales", promo: "Promo", info: "Info", system: "System" };
const TONE = { ok: "bg-ok-soft text-ok", bad: "bg-bad-soft text-bad", warn: "bg-warn-soft text-warn", brand: "bg-brand-soft text-brand-dark" };

function visual(n: N): { Icon: LucideIcon; tone: string } {
  const t = n.title.toLowerCase();
  switch (n.type) {
    case "ticket": return { Icon: Ticket, tone: TONE.ok };
    case "payment": return { Icon: WalletCards, tone: /fail|declin/.test(t) ? TONE.bad : TONE.ok };
    case "moderation": return /reject|flag|suspend/.test(t) ? { Icon: Ban, tone: TONE.bad } : { Icon: BadgeCheck, tone: TONE.ok };
    case "event": return /cancel/.test(t) ? { Icon: CalendarX, tone: TONE.warn } : { Icon: Megaphone, tone: TONE.brand };
    case "reminder": return { Icon: AlarmClock, tone: TONE.brand };
    case "checkin": return { Icon: QrCode, tone: TONE.ok };
    case "sales": return { Icon: TrendingUp, tone: TONE.brand };
    default: return { Icon: Megaphone, tone: TONE.brand };
  }
}

export default function NotificationCenter() {
  const [g, setG] = useState<G>("all");
  const { data, loading, error, reload } = useApi<Resp>(`/attendee/notifications?group=${g}`);
  const c = data?.counts;
  useEffect(() => { if (data) { window.dispatchEvent(new CustomEvent("mela:unread", { detail: data.counts.unread })); } }, [data]);

  const markAll = async () => { await API.put("/attendee/notifications/read", {}); reload(); };
  const open = async (n: N) => { if (!n.read) { await API.put("/attendee/notifications/read", { id: n.id }); reload(); } };
  const del = async (id: string) => { await API.delete(`/attendee/notifications/${id}`); reload(); };
  const pills: { id: G; label: string }[] = [
    { id: "all", label: `All (${c?.all ?? 0})` }, { id: "tickets", label: "Tickets & Payments" },
    { id: "events", label: "Events & Approvals" }, { id: "organizer", label: "Organizer & Check-in" },
  ];
  return (
    <>
      <div className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-display text-[28px] font-bold leading-tight text-ink sm:text-[40px]">Notification Center</h1>
          <p className="mt-1 text-[15px] text-ink-soft sm:text-[17px]">Real-time updates across bookings, organizer sales, and platform approvals.</p>
        </div>
        <button onClick={markAll} className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-[15px] font-medium text-ink hover:bg-surface-alt sm:mt-2"><CheckCheck size={18} />Mark all as read</button>
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        {pills.map((p) => (
          <button key={p.id} onClick={() => setG(p.id)} className={`rounded-xl border px-4 py-2 text-[15px] font-medium ${g === p.id ? "border-brand bg-brand text-white" : "border-line bg-white text-ink-soft hover:bg-surface-alt"}`}>{p.label}</button>
        ))}
      </div>
      <div className="mt-6 space-y-3">
        <State loading={loading && !data} error={error}>
          {(data?.notifications ?? []).map((n) => {
            const { Icon, tone } = visual(n);
            return (
              <div key={n.id} onClick={() => open(n)} className={`flex cursor-pointer items-start gap-4 rounded-[20px] border bg-white p-5 ${n.read ? "border-line" : "border-brand/40"}`}>
                <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${tone}`}><Icon size={22} /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {!n.read && <span className="h-2 w-2 rounded-full bg-brand" />}
                    <span className="font-display text-[18px] font-medium text-ink">{n.title}</span>
                    <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[13px] font-medium text-ink-soft">{LABEL[n.type] ?? "Info"}</span>
                  </div>
                  <p className="mt-1 text-[15px] text-ink-soft">{n.message}</p>
                  <p className="mt-1.5 font-mono text-[14px] text-ink-muted">{timeAgo(n.createdAt)}</p>
                </div>
                <button aria-label="Delete notification" onClick={(e) => { e.stopPropagation(); del(n.id); }} className="p-2 text-ink-soft hover:text-bad"><Trash2 size={18} /></button>
              </div>
            );
          })}
          {data && data.notifications.length === 0 && <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center text-ink-muted">You are all caught up.</div>}
        </State>
      </div>
    </>
  );
}
