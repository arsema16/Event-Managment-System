import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, Check, ChevronDown } from "lucide-react";
import { AttendeeHeader, Avatar, State } from "../../components/attendee";
import { useApi } from "../../lib/useApi";
import { Button } from "../../components/ui";
import { useAuth } from "../../lib/authContext";
import API, { apiError } from "../../lib/api";

interface Profile { name: string; email: string; phone: string; city: string; avatarUrl: string | null; prefs: { reminders: boolean; lowStock: boolean } }
const CITIES = ["Addis Ababa", "Adama", "Bahir Dar", "Dire Dawa", "Gondar", "Hawassa", "Jimma", "Mekelle"];

function resize(file: File, max = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => reject(new Error("Could not read image"));
    img.src = url;
  });
}

function Check2({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: string }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className="flex items-center gap-3 text-left text-[16px] text-ink">
      <span className={`grid h-6 w-6 place-items-center rounded-full ${on ? "bg-brand text-white" : "border border-line bg-white"}`}>{on && <Check size={14} strokeWidth={3} />}</span>{children}
    </button>
  );
}

export default function ProfileSettings() {
  const { data, loading, error } = useApi<Profile>("/attendee/profile");
  const { refresh, logout } = useAuth(); const nav = useNavigate();
  const [edits, setEdits] = useState<Profile | null>(null);
  const f = edits ?? data;
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const [pw, setPw] = useState({ cur: "", next: "", again: "" }); const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const save = async () => {
    if (!f) return;
    if (f.name.trim().length < 2) return setMsg({ ok: false, text: "Name must be at least 2 characters." });
    if (f.phone && !/^\+?[0-9 ()-]{7,20}$/.test(f.phone)) return setMsg({ ok: false, text: "Enter a valid phone number." });
    setSaving(true);
    try {
      await API.put("/attendee/profile", { name: f.name, phone: f.phone, city: f.city, avatarUrl: f.avatarUrl, prefs: f.prefs });
      await refresh(); setMsg({ ok: true, text: "Profile updated." });
    } catch (e) { setMsg({ ok: false, text: apiError(e, "Could not save changes.") }); }
    setSaving(false);
  };
  const pick = async (fl?: File) => {
    if (!fl) return;
    if (!fl.type.startsWith("image/")) return setMsg({ ok: false, text: "Please choose an image file." });
    try { const url = await resize(fl); setEdits((p) => { const base = p ?? data; return base && { ...base, avatarUrl: url }; }); } catch { setMsg({ ok: false, text: "Could not read that image." }); }
  };
  const changePw = async () => {
    if (pw.next.length < 8) return setPwMsg({ ok: false, text: "New password must be at least 8 characters." });
    if (pw.next !== pw.again) return setPwMsg({ ok: false, text: "Passwords do not match." });
    try { await API.put("/attendee/password", { currentPassword: pw.cur, newPassword: pw.next }); setPw({ cur: "", next: "", again: "" }); setPwMsg({ ok: true, text: "Password updated." }); }
    catch (e) { setPwMsg({ ok: false, text: apiError(e, "Could not change password.") }); }
  };

  return (
    <>
      <AttendeeHeader title="Profile Settings" subtitle="Manage your attendee identity, Telebirr phone, and ticket alerts." />
      <State loading={loading || !f} error={error}>
        {f && (
          <div className="max-w-full space-y-6 sm:max-w-[672px]">
            <section className="card rounded-[20px] p-4 sm:p-6">
              <div className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-center sm:gap-5">
                <button type="button" onClick={() => file.current?.click()} className="group relative" aria-label="Change photo">
                  <Avatar name={f.name} src={f.avatarUrl} size={64} />
                  <span className="absolute inset-0 grid place-items-center rounded-full bg-black/40 text-white opacity-0 transition group-hover:opacity-100"><Camera size={18} /></span>
                </button>
                <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
                <div>
                  <div className="font-display text-[24px] font-semibold text-ink">{f.name}</div>
                  <div className="text-[15px] text-ink-soft">Update your attendee identity, contact info, and ticket alerts.</div>
                </div>
              </div>
              <div className="mt-6 grid grid-cols-1 gap-x-5 gap-y-5 sm:grid-cols-2">
                <div><label className="label">Full Name</label><input className="field" value={f.name} onChange={(e) => setEdits({ ...f, name: e.target.value })} /></div>
                <div><label className="label">Email</label><input className="field" value={f.email} readOnly /></div>
                <div><label className="label">Phone (Telebirr / SMS Alerts)</label><input className="field" value={f.phone} onChange={(e) => setEdits({ ...f, phone: e.target.value })} placeholder="+251 9xx xxx xxx" /></div>
                <div><label className="label">Home City</label>
                  <div className="relative">
                    <select className="field appearance-none pr-10" value={f.city} onChange={(e) => setEdits({ ...f, city: e.target.value })}>
                      <option value="">Select a city</option>
                      {[...new Set([...(f.city ? [f.city] : []), ...CITIES])].map((c) => <option key={c}>{c}</option>)}
                    </select>
                    <ChevronDown size={18} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              </div>
              <div className="mt-6 space-y-3 border-t border-line pt-5">
                <Check2 on={f.prefs.reminders} onChange={(v) => setEdits({ ...f, prefs: { ...f.prefs, reminders: v } })}>Send SMS & email reminders 24 hours before an event</Check2>
                <Check2 on={f.prefs.lowStock} onChange={(v) => setEdits({ ...f, prefs: { ...f.prefs, lowStock: v } })}>Notify me when saved events have fewer than 20 tickets left</Check2>
              </div>
              {msg && <div className={`mt-4 text-sm ${msg.ok ? "text-ok" : "text-bad"}`}>{msg.text}</div>}
              <div className="mt-6 flex flex-wrap gap-3">
                <Button onClick={save} disabled={saving} size="lg" className="!py-3.5">{saving ? "Saving…" : "Save Changes"}</Button>
                <Button variant="ghost" size="lg" className="!py-3.5" onClick={() => { logout(); nav("/login"); }}>Sign Out</Button>
              </div>
            </section>
            <section className="card rounded-[20px] p-4 sm:p-6">
              <h3 className="font-display text-xl font-semibold">Change Password</h3>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div><label className="label">Current password</label><input type="password" className="field" value={pw.cur} onChange={(e) => setPw({ ...pw, cur: e.target.value })} /></div>
                <div><label className="label">New password</label><input type="password" className="field" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></div>
                <div><label className="label">Confirm new password</label><input type="password" className="field" value={pw.again} onChange={(e) => setPw({ ...pw, again: e.target.value })} /></div>
              </div>
              {pwMsg && <div className={`mt-3 text-sm ${pwMsg.ok ? "text-ok" : "text-bad"}`}>{pwMsg.text}</div>}
              <Button variant="ghost" className="mt-4" disabled={!pw.cur || !pw.next} onClick={changePw}>Update Password</Button>
            </section>
          </div>
        )}
      </State>
    </>
  );
}
