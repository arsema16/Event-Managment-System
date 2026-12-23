import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import API, { errMsg } from "../../lib/api";
import { AuthShell, BrandMark, StepStrip } from "../../components/public";

export default function PasswordRecovery() {
  const [email, setEmail] = useState(""); const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false); const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError("");
    try { await API.post("/auth/forgot-password", { email: email.trim() }); setSent(true); }
    catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };
  return (
    <AuthShell>
      <BrandMark />
      <h1 className="mt-6 text-center font-display text-[25px] font-bold leading-tight text-ink">Reset your password</h1>
      <p className="mt-2 text-center text-[15px] leading-relaxed text-ink-soft">Recover access to your MELA attendee or organizer account.</p>
      <StepStrip fill items={["1. Email", "2. New Password", "3. Complete"]} active={0} />
      <form onSubmit={submit}>
        <p className={`mt-5 rounded-xl px-2.5 py-2.5 text-[14px] leading-snug ${sent ? "bg-ok-soft text-ok" : "bg-[#f0eefe] text-[#2b1fa8]"}`}>
          {sent ? "If that email is registered, a reset link is on its way. Open it to choose a new password." : "Enter the email address associated with your account and we'll send reset instructions."}
        </p>
        <label className="label mt-5 !text-[13px]">Email address</label>
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="abebe@example.et" className="field !py-2.5" />
        {error && <p role="alert" className="mt-4 rounded-xl bg-bad-soft px-4 py-3 text-sm text-bad">{error}</p>}
        <button disabled={busy} className="mt-5 w-full rounded-xl bg-brand py-3 text-[15px] font-bold text-white hover:bg-brand-dark disabled:opacity-60">{busy ? "Sending…" : sent ? "Resend Reset Link" : "Send Reset Link"}</button>
      </form>
      <p className="mt-6 border-t border-line pt-4 text-center text-[14px] text-ink-soft">Remembered your password? <Link to="/login" className="font-medium text-brand">Sign in</Link></p>
    </AuthShell>
  );
}
