import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { useAuth, homeFor } from "../../lib/authContext";
import { AuthShell, BrandMark } from "../../components/public";
import { errMsg } from "../../lib/api";

const roles = [
  { id: "attendee", title: "Attendee", sub: "Discover & book tickets" },
  { id: "organizer", title: "Organizer", sub: "Create & sell events" },
] as const;

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const from = (loc.state as { from?: string } | null)?.from;
  const [role, setRole] = useState<"attendee" | "organizer">("attendee");
  const [f, setF] = useState({ name: "", phone: "", email: "", password: "" });
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [showPass, setShowPass] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError("");
    if (f.password.length < 8) { setError("Password must be at least 8 characters."); return; }
    setBusy(true);
    try {
      const u = await register({ name: f.name.trim(), email: f.email.trim(), password: f.password, phone: f.phone.trim() || undefined, role });
      nav("/verify-email", { replace: true, state: { next: from || homeFor(u.role) } });
    } catch (err) { setError(errMsg(err, "Registration failed")); }
    finally { setBusy(false); }
  };
  return (
    <AuthShell width="max-w-[512px]">
      <BrandMark />
      <h1 className="mt-6 text-center font-display text-[21px] font-bold leading-tight text-ink sm:text-[25px]">Create your account</h1>
      <p className="mt-2 text-center text-[14px] text-ink-soft sm:text-[15px]">Join to discover unforgettable events or host your own.</p>
      <form onSubmit={submit} className="mt-7">
        <div className="mb-2 text-[13px] font-medium text-ink">I want to join as</div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {roles.map((r) => (
            <button type="button" key={r.id} onClick={() => setRole(r.id)} className={`flex items-center gap-3 rounded-2xl px-4 py-3.5 text-left transition ${role === r.id ? "border-2 border-brand bg-[#fafaff]" : "border border-line bg-white"}`}>
              <span className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border ${role === r.id ? "border-brand bg-brand" : "border-gray-400"}`}>{role === r.id && <i className="h-1.5 w-1.5 rounded-full bg-white" />}</span>
              <span><span className="block font-display text-[16px] font-semibold text-ink">{r.title}</span><span className="block text-[13px] text-ink-soft">{r.sub}</span></span>
            </button>
          ))}
        </div>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div><label className="label !text-[13px]">Full name</label><input required value={f.name} onChange={set("name")} placeholder="Abebe Bikila" className="field !py-2.5" /></div>
          <div><label className="label !text-[13px]">Phone number</label><input type="tel" value={f.phone} onChange={set("phone")} placeholder="+251 911 234 567" className="field !py-2.5" /></div>
        </div>
        <div className="mt-4"><label className="label !text-[13px]">Email address</label><input required type="email" value={f.email} onChange={set("email")} placeholder="abebe@example.et" className="field !py-2.5" /></div>
        <div className="mt-4"><label className="label !text-[13px]">Password</label><div className="relative"><input required type={showPass ? "text" : "password"} minLength={8} value={f.password} onChange={set("password")} placeholder="At least 8 characters" className="field !py-2.5 !pr-11" /><button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink">{showPass ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></div>
        {error && <p role="alert" className="mt-4 rounded-xl bg-bad-soft px-4 py-3 text-sm text-bad">{error}</p>}
        <button disabled={busy} className="mt-6 w-full rounded-xl bg-brand py-3 text-[15px] font-bold text-white transition hover:bg-brand-dark disabled:opacity-60">{busy ? "Creating account…" : `Create ${role === "attendee" ? "Attendee" : "Organizer"} Account`}</button>
      </form>
      <p className="mt-6 text-center text-[14px] text-ink-soft sm:text-[15px]">Already have an account? <Link to="/login" state={loc.state} className="font-medium text-brand">Sign in</Link></p>
    </AuthShell>
  );
}
