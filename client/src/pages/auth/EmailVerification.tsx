import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, MailCheck } from "lucide-react";
import API, { errMsg } from "../../lib/api";
import { useAuth, homeFor } from "../../lib/authContext";
import { AuthShell, BrandMark, StepStrip } from "../../components/public";

type S = "default" | "invalid" | "expired" | "verified";
const order: S[] = ["default", "invalid", "expired", "verified"];

/** Verifies via the emailed link (?token=) or a 6-digit code; both hit the server for real. */
export default function EmailVerification() {
  const [sp] = useSearchParams();
  const token = sp.get("token");
  const { user, refresh } = useAuth();
  const nav = useNavigate();
  const next = (useLocation().state as { next?: string } | null)?.next;
  const [state, setState] = useState<S>("default");
  const [msg, setMsg] = useState("");
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(45);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const sentOnce = useRef(false);

  // link flow
  useEffect(() => {
    if (!token) return;
    setBusy(true);
    API.post("/auth/verify-email", { token }).then(() => { setState("verified"); refresh(); })
      .catch((e) => { setState("invalid"); setMsg(errMsg(e, "Invalid or expired verification link")); }).finally(() => setBusy(false));
  }, [token, refresh]);

  // code flow: send a code once when a signed-in, unverified user lands here
  useEffect(() => {
    if (token || !user || user.emailVerified || sentOnce.current) return;
    sentOnce.current = true;
    API.post("/public/email-otp/send").catch(() => {});
  }, [token, user]);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);
  useEffect(() => { if (user?.emailVerified && !token && state === "default") setState("verified"); }, [user, token, state]);

  const setDigit = (i: number, v: string) => {
    const d = v.replace(/\D/g, "").slice(-1);
    const n = [...digits]; n[i] = d; setDigits(n);
    if (state !== "default") setState("default");
    if (d && i < 5) refs.current[i + 1]?.focus();
  };
  const onPaste = (e: React.ClipboardEvent) => {
    const t = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!t) return; e.preventDefault();
    setDigits(Array.from({ length: 6 }, (_, i) => t[i] ?? "")); refs.current[Math.min(t.length, 5)]?.focus();
  };
  const verify = async () => {
    const code = digits.join("");
    if (!user) { setState("invalid"); setMsg("Please sign in to verify your email."); return; }
    if (code.length < 6) { setState("invalid"); setMsg("Enter the full 6-digit code."); return; }
    setBusy(true);
    try { await API.post("/public/email-otp/verify", { code }); setState("verified"); refresh(); }
    catch (e) { setState((e as { response?: { data?: { code?: string } } }).response?.data?.code === "expired" ? "expired" : "invalid"); setMsg(errMsg(e)); }
    finally { setBusy(false); }
  };
  const resend = async () => {
    if (!user) { setMsg("Please sign in to request a new code."); return; }
    try { await API.post("/public/email-otp/send"); setWait(45); setDigits(Array(6).fill("")); setState("default"); setMsg(""); refs.current[0]?.focus(); }
    catch (e) { setMsg(errMsg(e)); }
  };

  const dest = next || (user ? homeFor(user.role) : "/login");
  return (
    <AuthShell>
      <BrandMark />
      <span className="mx-auto mt-5 grid h-[48px] w-[48px] place-items-center rounded-full bg-[#f0eefe] text-brand"><MailCheck size={22} /></span>
      <h1 className="mt-3 text-center font-display text-[21px] font-bold text-ink sm:text-[25px]">{state === "verified" ? "Email verified" : "Verify your email"}</h1>
      {token ? (
        <p className="mt-2 text-center text-[14px] text-ink-soft sm:text-[15px]">{busy ? "Verifying your link…" : state === "verified" ? "Your email address has been confirmed." : msg}</p>
      ) : (
        <p className="mt-2 text-center text-[14px] leading-relaxed text-ink-soft sm:text-[15px]">We sent a 6-digit verification code to <span className="text-ink">{user?.email ?? "abebe@example.et"}</span>.</p>
      )}

      {!token && <StepStrip items={["Default", "Invalid OTP", "Expired OTP", "Verified"]} active={order.indexOf(state)} />}

      {state === "verified" ? (
        <div className="mt-8 text-center">
          <CheckCircle2 size={44} className="mx-auto text-ok" />
          <button onClick={() => nav(dest, { replace: true })} className="mt-6 w-full rounded-xl bg-brand py-3.5 text-[16px] font-bold text-white hover:bg-brand-dark">{user ? "Continue" : "Sign In"}</button>
        </div>
      ) : !token ? (
        <>
          <div className="mt-6 grid grid-cols-6 gap-2 sm:gap-2.5" onPaste={onPaste}>
            {digits.map((d, i) => (
              <input key={i} ref={(el) => { refs.current[i] = el; }} inputMode="numeric" maxLength={1} value={d} aria-label={`Digit ${i + 1}`}
                onChange={(e) => setDigit(i, e.target.value)} onKeyDown={(e) => { if (e.key === "Backspace" && !d && i > 0) refs.current[i - 1]?.focus(); if (e.key === "Enter") verify(); }}
                className={`aspect-square w-full rounded-xl border bg-surface-alt text-center font-display text-xl font-semibold text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 sm:text-2xl ${state === "invalid" || state === "expired" ? "border-bad" : "border-line"}`} />
            ))}
          </div>
          {(state === "invalid" || state === "expired") && msg && <p role="alert" className="mt-3 text-sm text-bad">{msg}</p>}
          <button onClick={verify} disabled={busy} className="mt-6 w-full rounded-xl bg-brand py-3 text-[15px] font-bold text-white hover:bg-brand-dark disabled:opacity-60">{busy ? "Verifying…" : "Verify Email"}</button>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-[14px]">
            <span className="text-ink-soft">Didn't receive a code?</span>
            <button onClick={resend} disabled={wait > 0} className="font-medium text-brand disabled:opacity-60">{wait > 0 ? `Resend OTP (0:${String(wait).padStart(2, "0")})` : "Resend OTP"}</button>
          </div>
          {next && <button onClick={() => nav(next, { replace: true })} className="mt-3 w-full text-center text-sm text-ink-muted hover:text-ink">Skip for now</button>}
        </>
      ) : token && state === "invalid" && user ? (
        <button onClick={() => nav("/verify-email", { replace: true })} className="mt-6 w-full rounded-xl bg-brand py-3.5 font-bold text-white">Use a 6-digit code instead</button>
      ) : null}
      <p className="mt-5 border-t border-line pt-4 text-center text-[14px]"><Link to="/login" className="text-brand">← Back to Login</Link></p>
    </AuthShell>
  );
}
