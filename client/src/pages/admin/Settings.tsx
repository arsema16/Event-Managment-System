import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { PageHeader } from "../../components/ui";
import { LoadState, Toast } from "../../components/admin";
import API, { apiError } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import { useToast } from "../../components/admin/helpers";

interface S { platformFeePercent: number; currency: string; requireEventApproval: boolean; enforce2fa: boolean }

function Toggle({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} aria-label={label} onClick={onChange}
      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${on ? "bg-brand text-white" : "border-2 border-line bg-white"}`}>
      {on && <Check size={18} strokeWidth={3} />}
    </button>
  );
}

export default function Settings() {
  const { data, loading, error, reload } = useApi<S>("/admin/settings");
  const [fee, setFee] = useState("5");
  const [approval, setApproval] = useState(true);
  const [twoFa, setTwoFa] = useState(true);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  useEffect(() => { if (data) { setFee(String(data.platformFeePercent)); setApproval(data.requireEventApproval); setTwoFa(data.enforce2fa); } }, [data]);
  const save = async () => {
    const n = Number(fee);
    if (fee.trim() === "" || !Number.isFinite(n) || n < 0 || n > 100) return toast.show("Platform fee must be between 0 and 100");
    setBusy(true);
    try { await API.put("/admin/settings", { platformFeePercent: n, requireEventApproval: approval, enforce2fa: twoFa }); toast.show("Configuration saved"); void reload(); }
    catch (e) { toast.show(apiError(e, "Something went wrong")); } finally { setBusy(false); }
  };
  return (
    <div className="w-full max-w-3xl">
      <PageHeader title="Platform Settings" subtitle="Configure ETB fee rules, notification defaults, and administrator security policies." />
      <LoadState loading={loading} error={error} onRetry={reload} hasData={!!data} />
      {data && (
        <div className="space-y-8">
          <section className="card p-4 sm:p-6 md:p-10">
            <h2 className="font-display text-xl font-semibold sm:text-2xl">Platform Configuration</h2>
            <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div><label className="mb-2 block text-[17px] text-ink">Platform Service Fee (%)</label>
                <input type="number" min={0} max={100} step="0.1" className="field py-4 text-[17px]" value={fee} onChange={(e) => setFee(e.target.value)} /></div>
              <div><label className="mb-2 block text-[17px] text-ink">Default Currency</label>
                <input disabled className="field bg-gray-100 py-4 text-[17px] text-ink-soft" value={data.currency === "ETB" ? "ETB (Ethiopian Birr)" : data.currency} readOnly /></div>
            </div>
          </section>
          <section className="card p-4 sm:p-6 md:p-10">
            <h2 className="font-display text-xl font-semibold sm:text-2xl">Security &amp; Moderation</h2>
            <div className="mt-4 divide-y divide-line">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4">
                <div className="min-w-0 flex-1"><div className="text-sm sm:text-[17px]">Require Admin Approval for New Events</div><div className="text-sm text-ink-soft sm:text-[17px]">All new organizer submissions enter moderation queue before publishing.</div></div>
                <Toggle on={approval} onChange={() => setApproval(!approval)} label="Require admin approval" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4 pt-4">
                <div className="min-w-0 flex-1"><div className="text-sm sm:text-[17px]">Enforce Two-Factor Authentication (2FA)</div><div className="text-sm text-ink-soft sm:text-[17px]">Required for all administrator accounts accessing financial reports.</div></div>
                <Toggle on={twoFa} onChange={() => setTwoFa(!twoFa)} label="Enforce 2FA" />
              </div>
            </div>
          </section>
          <div className="flex justify-end">
            <button disabled={busy} onClick={save} className="w-full rounded-xl bg-brand px-6 py-4 text-base font-semibold text-white hover:bg-brand-dark disabled:opacity-60 sm:w-auto sm:px-9 sm:py-5 sm:text-lg">{busy ? "Saving…" : "Save Configuration"}</button>
          </div>
        </div>
      )}
      <Toast msg={toast.msg} />
    </div>
  );
}
