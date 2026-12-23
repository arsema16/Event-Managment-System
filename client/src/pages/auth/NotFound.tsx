import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, X } from "lucide-react";
import { Logo } from "../../components/ui";

type Tab = "404" | "500" | "401" | "session" | "network" | "skeleton";
const tabs: { id: Tab; label: string }[] = [
  { id: "404", label: "404 Not Found" }, { id: "500", label: "500 Server Error" }, { id: "401", label: "Unauthorized" },
  { id: "session", label: "Session Expired" }, { id: "network", label: "Network Error" }, { id: "skeleton", label: "Skeleton Loaders & Toasts" },
];
const states: Record<Exclude<Tab, "skeleton">, { code: string; title: string; text: string; primary: [string, string]; secondary?: [string, string] }> = {
  "404": { code: "404", title: "Page not found", text: "The event or page you're looking for may have moved or no longer exists.", primary: ["Explore Events", "/events"], secondary: ["Go Home", "/"] },
  "500": { code: "500", title: "Something went wrong", text: "An unexpected error occurred on our side. Please try again in a moment.", primary: ["Try Again", "reload"], secondary: ["Go Home", "/"] },
  "401": { code: "403", title: "Access denied", text: "You don't have permission to view this page with your current account.", primary: ["Go Home", "/"], secondary: ["Switch Account", "/login"] },
  session: { code: "401", title: "Session expired", text: "For your security you've been signed out. Please sign in again to continue.", primary: ["Sign In", "/login"], secondary: ["Go Home", "/"] },
  network: { code: "OFFLINE", title: "You're offline", text: "We can't reach MELA right now. Check your connection and try again.", primary: ["Retry", "reload"], secondary: ["Go Home", "/"] },
};

function Action({ to, label, primary }: { to: string; label: string; primary?: boolean }) {
  const cls = primary ? "rounded-xl bg-brand px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-brand-dark" : "rounded-xl border border-line bg-surface-alt px-5 py-2.5 text-[14px] font-semibold text-ink";
  return to === "reload" ? <button onClick={() => window.location.reload()} className={cls}>{label}</button> : <Link to={to} className={cls}>{label}</Link>;
}

export default function NotFound() {
  const [tab, setTab] = useState<Tab>("404");
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const toast = (text: string) => { const id = Date.now(); setToasts((t) => [...t, { id, text }]); setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500); };
  const st = tab === "skeleton" ? null : states[tab];
  return (
    <div className="min-h-screen bg-surface-alt">
      <header className="border-b border-line bg-white">
        <div className="mx-auto grid h-[64px] max-w-[1280px] grid-cols-3 items-center px-8">
          <Logo /><span className="text-center text-[14px] text-ink-soft">Application &amp; Feedback States</span>
          <Link to="/" className="text-right text-[15px] font-semibold text-brand">← Back to Home</Link>
        </div>
      </header>
      <main className="mx-auto max-w-[1024px] px-8 pt-9">
        <div className="flex flex-wrap gap-1.5 border-b border-line pb-6">
          {tabs.map((t) => <button key={t.id} onClick={() => setTab(t.id)} className={`rounded-xl px-3.5 py-2 text-[13px] font-medium ${tab === t.id ? "bg-brand text-white" : "border border-line bg-white text-ink-soft"}`}>{t.label}</button>)}
        </div>
        <div className="mt-8 rounded-[28px] border border-line bg-white px-6 py-14 text-center">
          {st ? (<>
            <div className="font-mono text-[42px] font-medium leading-none text-brand">{st.code}</div>
            <h1 className="mt-5 font-display text-[32px] font-bold text-ink">{st.title}</h1>
            <p className="mx-auto mt-3 max-w-[430px] text-[16px] text-ink-soft">{st.text}</p>
            <div className="mt-7 flex justify-center gap-2"><Action to={st.primary[1]} label={st.primary[0]} primary />{st.secondary && <Action to={st.secondary[1]} label={st.secondary[0]} />}</div>
          </>) : (<>
            <div className="mx-auto grid max-w-[640px] gap-4 sm:grid-cols-2">
              {[0, 1].map((i) => <div key={i} className="overflow-hidden rounded-2xl border border-line text-left"><div className="h-28 animate-pulse bg-gray-100" /><div className="space-y-2 p-4"><div className="h-3 w-1/3 animate-pulse rounded bg-gray-100" /><div className="h-4 w-3/4 animate-pulse rounded bg-gray-100" /><div className="h-3 w-1/2 animate-pulse rounded bg-gray-100" /></div></div>)}
            </div>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <button onClick={() => toast("Ticket added to your wishlist")} className="rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white">Success toast</button>
              <button onClick={() => toast("Something went wrong - please retry")} className="rounded-xl border border-line px-5 py-3 text-sm font-semibold text-ink">Error toast</button>
            </div>
          </>)}
        </div>
      </main>
      <div className="fixed bottom-6 right-6 space-y-2" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className="flex items-center gap-2 rounded-xl bg-[#10121b] px-4 py-3 text-sm text-white shadow-pop"><CheckCircle2 size={16} className="text-ok" />{t.text}<X size={14} className="ml-2 opacity-60" /></div>)}
      </div>
    </div>
  );
}
