import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import API, { errMsg } from "../../lib/api";
import { AuthShell, BrandMark, StepStrip } from "../../components/public";

export default function ResetPassword() {
  const [sp] = useSearchParams();
  const token = sp.get("token") ?? "";
  const [pw, setPw] = useState(""); const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false); const [done, setDone] = useState(false); const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError("");
    if (pw.length < 8) return setError("Password must be at least 8 characters.");
    if (pw !== pw2) return setError("Passwords do not match.");
    setBusy(true);
    try { await API.post("/auth/reset-password", { token, password: pw }); setDone(true); }
    catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };
  return (
    <AuthShell>
      <BrandMark />
      <h1 className="mt-6 text-center font-display text-[25px] font-bold leading-tight text-ink">{done ? "Password updated" : "Choose a new password"}</h1>
      <p className="mt-2 text-center text-[15px] leading-relaxed text-ink-soft">Recover access to your MELA attendee or organizer account.</p>
      <StepStrip fill items={["1. Email", "2. New Password", "3. Complete"]} active={done ? 2 : 1} />
      {done ? (
        <div className="mt-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-ok-soft text-ok"><CheckCircle2 size={28} /></span>
          <p className="mt-4 text-ink-soft">Your password has been changed. You can now sign in.</p>
          <Link to="/login" className="mt-6 block rounded-xl bg-brand py-3 text-[15px] font-bold text-white hover:bg-brand-dark">Sign In</Link>
        </div>
      ) : !token ? (
        <p className="mt-6 rounded-xl bg-bad-soft px-4 py-3 text-sm text-bad">This reset link is missing its token. <Link to="/forgot-password" className="font-semibold underline">Request a new link</Link>.</p>
      ) : (
        <form onSubmit={submit}>
          <label className="label mt-5 !text-[13px]">New password</label>
          <input type="password" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="At least 8 characters" className="field !py-2.5" />
          <label className="label mt-4">Confirm password</label>
          <input type="password" required value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder="Repeat your password" className="field !py-2.5" />
          {error && <p role="alert" className="mt-4 rounded-xl bg-bad-soft px-4 py-3 text-sm text-bad">{error} {/expired|invalid/i.test(error) && <Link to="/forgot-password" className="font-semibold underline">Request a new link</Link>}</p>}
          <button disabled={busy} className="mt-5 w-full rounded-xl bg-brand py-3 text-[15px] font-bold text-white hover:bg-brand-dark disabled:opacity-60">{busy ? "Saving…" : "Update Password"}</button>
        </form>
      )}
      <p className="mt-6 border-t border-line pt-4 text-center text-[14px] text-ink-soft">Remembered your password? <Link to="/login" className="font-medium text-brand">Sign in</Link></p>
    </AuthShell>
  );
}
