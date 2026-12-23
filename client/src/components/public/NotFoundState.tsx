import { Link } from "react-router-dom";

/** The 404 card from "System & Error States" (reused for missing events/organizers). */
export default function NotFoundState({ title = "Page not found", text = "The event or page you're looking for may have moved or no longer exists." }: { title?: string; text?: string }) {
  return (
    <div className="mx-auto max-w-[960px] px-8 py-16">
      <div className="rounded-[28px] border border-line bg-white px-6 py-20 text-center shadow-card">
        <div className="font-mono text-[56px] font-semibold leading-none text-brand">404</div>
        <h1 className="mt-8 font-display text-[40px] font-bold text-ink">{title}</h1>
        <p className="mx-auto mt-4 max-w-[430px] text-lg text-ink-soft">{text}</p>
        <div className="mt-8 flex justify-center gap-3">
          <Link to="/events" className="rounded-xl bg-brand px-6 py-3.5 font-semibold text-white hover:bg-brand-dark">Explore Events</Link>
          <Link to="/" className="rounded-xl border border-line bg-surface-alt px-6 py-3.5 font-semibold text-ink">Go Home</Link>
        </div>
      </div>
    </div>
  );
}
