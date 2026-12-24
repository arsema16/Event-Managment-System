import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { ErrorBox, MiniEventCard, type PublicEvent } from "../../components/public";
import { useApi } from "../../lib/useApi";
import { CATEGORIES, categoryImage } from "../../lib/format";

interface Cat { name: string; description: string; count: number }

export default function Categories() {
  const cats = useApi<Cat[]>("/public/categories");
  const [sel, setSel] = useState<string>(CATEGORIES[0]);
  const events = useApi<PublicEvent[]>(`/public/events?category=${encodeURIComponent(sel)}&sort=date`);
  const list = cats.data ?? CATEGORIES.map((name) => ({ name, description: "", count: 0 }));

  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-8 pt-14 sm:px-6 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-8">
        <div>
          <div className="font-mono text-sm font-medium uppercase tracking-wider text-brand">Browse by interest</div>
          <h1 className="mt-2 font-display text-[32px] font-bold leading-none tracking-tight text-ink sm:text-[44px]">Event Categories</h1>
          <p className="mt-3 text-[16px] text-ink-soft">Explore live concerts, tech conferences, culinary pop-ups, and cultural gatherings across Ethiopia.</p>
        </div>
        <Link to="/events" className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-5 py-3 text-[15px] font-semibold text-ink shadow-card">View All Events <ArrowRight size={16} /></Link>
      </div>

      {cats.error && <div className="mt-8"><ErrorBox msg={cats.error} onRetry={cats.reload} /></div>}
      <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {list.map((c) => (
          <button key={c.name} onClick={() => setSel(c.name)} className={`overflow-hidden rounded-[20px] bg-white text-left transition hover:shadow-pop ${sel === c.name ? "border-2 border-brand" : "border border-line"}`}>
            <div className="relative aspect-[1.6/1] overflow-hidden bg-gray-100">
              <img src={categoryImage(c.name)} alt="" loading="lazy" className="h-full w-full object-cover" />
              <span className="absolute right-3 top-3 rounded-lg bg-[#1f2330]/90 px-2.5 py-1 font-mono text-xs text-white">{cats.data ? c.count : "–"} events</span>
            </div>
            <div className="p-5">
              <div className="font-display text-xl font-semibold text-ink">{c.name}</div>
              <p className="mt-1.5 text-sm leading-snug text-ink-soft">{c.description}</p>
            </div>
          </button>
        ))}
      </div>

      <div className="mt-12 border-t border-line pt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-[26px] font-bold text-ink sm:text-[32px]">{sel} Events</h2>
            <p className="mt-1 text-ink-soft">Click any category card above to preview upcoming experiences.</p>
          </div>
          <Link to={`/events?category=${encodeURIComponent(sel)}`} className="text-[15px] font-semibold text-brand">Explore full directory →</Link>
        </div>
        <div className="mt-7 grid gap-6 sm:grid-cols-2 md:grid-cols-3">
          {events.error ? <div className="col-span-full"><ErrorBox msg={events.error} onRetry={events.reload} /></div>
            : events.loading ? [0, 1, 2].map((i) => <div key={i} className="h-[380px] animate-pulse rounded-[20px] bg-gray-100" />)
            : events.data?.length ? events.data.slice(0, 3).map((e) => <MiniEventCard key={e.id} e={e} />)
            : <p className="col-span-full rounded-2xl border border-dashed border-line bg-white p-10 text-center text-ink-muted">No upcoming events in this category yet.</p>}
        </div>
      </div>
    </div>
  );
}
