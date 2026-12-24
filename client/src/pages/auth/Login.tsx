import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { useAuth, homeFor } from "../../lib/authContext";
import { AuthShell, BrandMark } from "../../components/public";
import { errMsg } from "../../lib/api";

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const from = (loc.state as { from?: string } | null)?.from;
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [show, setShow] = useState(false); const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError("");
    try { const u = await login(email.trim(), password); nav(from || homeFor(u.role), { replace: true }); }
    catch (err) { setError(errMsg(err, "Sign in failed")); }
    finally { setBusy(false); }
  };
  return (
    <AuthShell>
      <BrandMark />
      <h1 className="mt-6 text-center font-display text-[21px] font-bold leading-tight text-ink sm:text-[25px]">Welcome back</h1>
      <p className="mt-2 text-center text-[14px] leading-relaxed text-ink-soft sm:text-[15px]">Sign in to access your digital tickets or manage your events.</p>
      <form onSubmit={submit} className="mt-7">
        <label className="label !text-[13px]" htmlFor="email">Email address</label>
        <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="abebe@example.et" className="field !py-2.5" />
        <div className="mb-1.5 mt-5 flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="pw" className="text-[13px] font-medium text-ink">Password</label>
          <Link to="/forgot-password" className="text-sm font-semibold text-brand">Forgot password?</Link>
        </div>
        <div className="relative">
          <input id="pw" type={show ? "text" : "password"} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" className="field !py-2.5 pr-12" />
          <button type="button" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow(!show)} className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-soft">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
        </div>
        {error && <p role="alert" className="mt-4 rounded-xl bg-bad-soft px-4 py-3 text-sm text-bad">{error}</p>}
        <button disabled={busy} className="mt-6 w-full rounded-xl bg-brand py-3 text-[15px] font-bold text-white transition hover:bg-brand-dark disabled:opacity-60">{busy ? "Signing in…" : "Sign In"}</button>
      </form>
      <p className="mt-6 text-center text-[14px] text-ink-soft sm:text-[15px]">Don't have an account? <Link to="/register" state={loc.state} className="text-brand">Create an account</Link></p>
    </AuthShell>
  );
}
