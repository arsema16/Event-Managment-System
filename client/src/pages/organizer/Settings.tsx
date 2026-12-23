import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import API, { apiError } from "../../lib/api";
import { Badge, Button, PageHeader } from "../../components/ui";
import { useAuth } from "../../lib/authContext";
import { ErrorBox, Spinner, Toast } from "../../components/organizer/shared";

interface Profile { name: string; email: string; phone: string | null; orgName: string | null; orgTin: string | null; orgCity: string | null; payoutMethod: string | null; kycStatus: string; prefEmail: boolean; prefPush: boolean }

function Check2({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <div className="flex items-center justify-between py-3">
      <span className="text-[17px] text-ink">{label}</span>
      <button type="button" role="checkbox" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`grid h-7 w-7 place-items-center rounded-full ${on ? "bg-brand text-white" : "border border-line bg-white"}`}>{on && <Check size={16} strokeWidth={3} />}</button>
    </div>
  );
}

export default function Settings() {
  const { refresh } = useAuth();
  const [p, setP] = useState<Profile | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { API.get("/organizer/profile").then((r) => setP(r.data)).catch((e) => setErr(apiError(e, "Could not load your profile."))); }, []);
  const set = (patch: Partial<Profile>) => setP((x) => (x ? { ...x, ...patch } : x));

  const save = async () => {
    if (!p) return; setMsg(null);
    if (!p.orgName?.trim()) return setMsg({ tone: "bad", text: "Organization name is required." });
    setSaving(true);
    try {
      const { data } = await API.put("/organizer/profile", { orgName: p.orgName, phone: p.phone || "", orgTin: p.orgTin || "", orgCity: p.orgCity || "", payoutMethod: p.payoutMethod || undefined, prefEmail: p.prefEmail, prefPush: p.prefPush });
      setP(data); await refresh(); setMsg({ tone: "ok", text: "Settings saved." });
    } catch (e) { setMsg({ tone: "bad", text: apiError(e) }); }
    finally { setSaving(false); }
  };

  const header = <PageHeader title="Organizer Settings" subtitle="Update collective profile, Telebirr settlement details, and team permissions." actions={<Link to="/"><Button variant="ghost" size="sm" className="!py-3">Back to MELA Home</Button></Link>} />;
  if (err) return <>{header}<ErrorBox>{err}</ErrorBox></>;
  if (!p) return <>{header}<Spinner /></>;
  const kyc = p.kycStatus === "verified" ? { t: "Verified", tone: "ok" as const, d: "Commercial license & TIN verified for instant ETB payouts." } : p.kycStatus === "pending" ? { t: "Pending", tone: "warn" as const, d: "Your TIN was submitted. MELA is reviewing your documents." } : { t: "Not started", tone: "neutral" as const, d: "Add your TIN to start KYC verification for ETB payouts." };

  return (
    <>
      {header}
      {msg && <Toast tone={msg.tone}>{msg.text}</Toast>}
      <div className="grid grid-cols-[1fr_302px] items-start gap-6">
        <div className="card p-8">
          <h2 className="text-2xl font-semibold text-ink">Collective Profile & Payouts</h2>
          <p className="mt-1 text-sm text-ink-soft">Visible on event pages and used for ETB settlements.</p>
          <div className="mt-7 grid grid-cols-2 gap-5">
            <div><label className="label">Organization Name</label><input className="field" value={p.orgName || ""} onChange={(e) => set({ orgName: e.target.value })} /></div>
            <div><label className="label">Support Email</label><input className="field cursor-not-allowed !bg-gray-100 text-ink-muted" readOnly value={p.email} title="Your account email" /></div>
            <div><label className="label">Telebirr / CBE Birr Number</label><input className="field" value={p.phone || ""} onChange={(e) => set({ phone: e.target.value })} placeholder="+251 9XX XXX XXX" /></div>
            <div><label className="label">Settlement Currency</label><input className="field cursor-not-allowed !bg-gray-100 text-ink-muted" readOnly value="Ethiopian Birr (ETB)" /></div>
            <div><label className="label">Payout Method</label><select className="field" value={p.payoutMethod || ""} onChange={(e) => set({ payoutMethod: e.target.value })}><option value="" disabled>Select a method</option><option>Telebirr Merchant</option><option>CBE Birr Business</option></select></div>
            <div><label className="label">TIN</label><input className="field font-mono" value={p.orgTin || ""} onChange={(e) => set({ orgTin: e.target.value })} placeholder="0012345678" /></div>
            <div><label className="label">City</label><input className="field" value={p.orgCity || ""} onChange={(e) => set({ orgCity: e.target.value })} placeholder="Addis Ababa" /></div>
          </div>
          <div className="mt-6 border-t border-line pt-5">
            <div className="text-[15px] font-medium text-ink">Notifications</div>
            <Check2 on={p.prefEmail} onChange={(v) => set({ prefEmail: v })} label="Email summary for every ticket order" />
            <Check2 on={p.prefPush} onChange={(v) => set({ prefPush: v })} label="Alert when a ticket tier reaches 90% capacity" />
          </div>
          <div className="mt-4 flex justify-end border-t border-line pt-6"><Button disabled={saving} onClick={save}>{saving ? "Saving…" : "Save Settings"}</Button></div>
        </div>
        <div className="space-y-6">
          <div className="card p-6"><div className="flex items-center justify-between"><span className="text-[17px] font-medium text-ink">KYC Verification</span><Badge tone={kyc.tone}>{kyc.t}</Badge></div><p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{kyc.d}</p></div>
          <div className="card p-6">
            <div className="text-[17px] font-medium text-ink">Switch Workspace</div><p className="mt-2 text-[15px] text-ink-soft">Jump to another MELA role view.</p>
            <div className="mt-4 space-y-2">
              <Link to="/attendee" className="block rounded-xl border border-line bg-white px-4 py-3 text-[15px] font-medium text-ink hover:bg-surface-alt">Attendee Dashboard</Link>
              <Link to="/admin" className="block rounded-xl border border-line bg-white px-4 py-3 text-[15px] font-medium text-ink hover:bg-surface-alt">Admin Console</Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
