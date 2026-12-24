import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, PageHeader } from "../../components/ui";
import { LoadState, Toast } from "../../components/admin";
import API, { apiError } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import { useToast } from "../../components/admin/helpers";

interface Tpl { name: string; category: string; channels: string[]; status: string; tone: "ok" | "warn" | "neutral"; lastDispatched: string | null }
interface Bc { title: string; audience: string; recipients: number; sentAt: string; channels: string[] }
interface Data { templates: Tpl[]; broadcasts: Bc[] }
const ago = (d: string | null) => {
  if (!d) return "Never";
  const m = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
  if (m < 1) return "Just now";
  if (m < 60) return `${m} min${m === 1 ? "" : "s"} ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const days = Math.round(h / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
};

export default function Notifications() {
  const { data, loading, error, reload } = useApi<Data>("/admin/notifications");
  const [form, setForm] = useState({ title: "", message: "", audience: "all", email: false, sms: false });
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const send = async () => {
    setBusy(true);
    try {
      const r = await API.post("/admin/notifications/broadcast", { title: form.title, message: form.message, audience: form.audience, channels: [form.email && "email", form.sms && "sms"].filter(Boolean) });
      const d = (r.data.delivery || {}) as Record<string, { attempted: number; sent: number; failed: number; firstError?: string }>;
      const parts = Object.entries(d).map(([ch, v]) => `${ch}: ${v.sent} sent, ${v.failed} failed${v.firstError ? ` (${v.firstError})` : ""}`);
      toast.show(`In-app to ${r.data.recipients} users${parts.length ? ` - ${parts.join("; ")}` : ""}`); setForm({ ...form, title: "", message: "" }); void reload();
    } catch (e) { toast.show(apiError(e, "Something went wrong")); } finally { setBusy(false); }
  };
  return (
    <div>
      <PageHeader title="Notification Delivery & Templates" subtitle="Monitor email, SMS, and in-app delivery statuses across all platform events."
        actions={<Link to="/notifications" className="rounded-xl border border-line bg-white px-6 py-3.5 text-[17px] font-semibold shadow-card hover:bg-surface-alt">User Notification Center</Link>} />
      <LoadState loading={loading} error={error} onRetry={reload} hasData={!!data} />
      {data && (
        <div className="space-y-8">
          <section className="card overflow-hidden">
            <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-surface-alt"><tr>
                <th className="th">Template / Trigger</th><th className="th">Category</th><th className="th">Channels</th><th className="th">Delivery Status</th><th className="th text-right">Last Dispatched</th>
              </tr></thead>
              <tbody className="divide-y divide-line">
                {data.templates.map((t) => (
                  <tr key={t.name}>
                    <td className="td py-5 text-[17px]">{t.name}</td>
                    <td className="td text-ink-soft">{t.category}</td>
                    <td className="td text-[17px]">{t.channels.join(" · ")}</td>
                    <td className="td"><Badge tone={t.tone}>{t.status}</Badge></td>
                    <td className="td text-right text-ink-soft">{ago(t.lastDispatched)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </section>

          <section className="card p-4 sm:p-6 md:p-8">
            <h2 className="font-display text-2xl font-semibold">Send Broadcast</h2>
            <p className="text-ink-soft">Push an announcement to platform users as an in-app notification.</p>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div><label className="label">Title</label><input className="field" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
              <div><label className="label">Audience</label>
                <select className="field" value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
                  <option value="all">Everyone</option><option value="attendees">Attendees</option><option value="organizers">Organizers</option>
                </select></div>
              <div className="md:col-span-2"><label className="label">Message</label><textarea className="field min-h-[96px]" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></div>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex gap-6 text-sm">
                <label className="flex items-center gap-2"><input type="checkbox" checked disabled /> In-App</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={form.email} onChange={(e) => setForm({ ...form, email: e.target.checked })} /> Email</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={form.sms} onChange={(e) => setForm({ ...form, sms: e.target.checked })} /> SMS</label>
              </div>
              <Button disabled={busy || !form.title.trim() || !form.message.trim()} onClick={send}>{busy ? "Sending…" : "Send Broadcast"}</Button>
            </div>
            {data.broadcasts.length > 0 && (
              <div className="mt-6 divide-y divide-line border-t border-line">
                {data.broadcasts.slice(0, 5).map((b, i) => (
                  <div key={i} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm sm:items-center">
                    <div><span className="font-medium">{b.title}</span> <span className="text-ink-soft">· {b.audience} · {b.recipients} recipients</span></div>
                    <span className="text-ink-soft">{ago(b.sentAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
      <Toast msg={toast.msg} />
    </div>
  );
}
