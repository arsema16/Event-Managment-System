import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronDown, Search } from "lucide-react";
import { CardSkeletons, ErrorBox, EventCard, type PublicEvent } from "../../components/public";
import { useApi } from "../../lib/useApi";
import { CATEGORIES } from "../../lib/format";

const MAX = 5000;
const dates = [{ id: "any", label: "Any Date" }, { id: "weekend", label: "This Weekend" }, { id: "month", label: "This Month" }, { id: "custom", label: "Custom Range" }];

function Radio({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-2.5 py-1 text-left text-[15px] text-ink">
      <span className={`grid h-[18px] w-[18px] place-items-center rounded-full border ${on ? "border-brand bg-brand" : "border-gray-300 bg-white"}`}>{on && <i className="h-1.5 w-1.5 rounded-full bg-white" />}</span>
      {label}
    </button>
  );
}

export default function EventDiscovery() {
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const category = sp.get("category") ?? "";
  const city = sp.get("city") ?? "";
  const date = sp.get("date") ?? "any";
  const sort = sp.get("sort") ?? "popularity";
  const maxPrice = Number(sp.get("maxPrice") ?? MAX);
  const minPrice = Number(sp.get("minPrice") ?? 0);
  const dateFrom = sp.get("dateFrom") ?? "";
  const dateTo = sp.get("dateTo") ?? "";
  const [price, setPrice] = useState(maxPrice);
  const [minPriceInput, setMinPriceInput] = useState(minPrice);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const cities = useApi<string[]>("/public/cities");

  const set = useCallback((k: string, v: string | null) => {
    setSp((prev) => {
      const n = new URLSearchParams(prev);
      if (v === null || v === "" || (k === "date" && v === "any") || (k === "maxPrice" && Number(v) >= MAX)) n.delete(k); else n.set(k, v);
      return n;
    }, { replace: true });
  }, [setSp]);

  // debounce the search box into the URL
  useEffect(() => {
    const t = setTimeout(() => { if ((sp.get("q") ?? "") !== q.trim()) set("q", q.trim()); }, 300);
    return () => clearTimeout(t);
  }, [q, sp, set]);

  // keep the search box and price slider in step with the URL (back button, "Reset all")
  const urlQ = sp.get("q") ?? "";
  const [synced, setSynced] = useState({ q: urlQ, price: maxPrice, minPrice });
  if (synced.q !== urlQ || synced.price !== maxPrice || synced.minPrice !== minPrice) {
    setSynced({ q: urlQ, price: maxPrice, minPrice });
    setQ(urlQ);
    setPrice(maxPrice);
    setMinPriceInput(minPrice);
  }

  const params = new URLSearchParams();
  if (sp.get("q")) params.set("q", sp.get("q")!);
  if (category) params.set("category", category);
  if (city) params.set("city", city);
  if (date !== "any") params.set("date", date);
  if (dateFrom) params.set("dateFrom", dateFrom);
  if (dateTo) params.set("dateTo", dateTo);
  if (maxPrice < MAX) params.set("maxPrice", String(maxPrice));
  if (minPrice > 0) params.set("minPrice", String(minPrice));
  params.set("sort", sort);
  const { data, loading, error, reload } = useApi<PublicEvent[]>(`/public/events?${params}`);

  const filterPanel = (
    <aside className="card h-fit rounded-[20px] p-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold text-ink">Filters</h2>
        <button onClick={() => { setQ(""); setPrice(MAX); setMinPriceInput(0); setSp({}, { replace: true }); }} className="text-sm font-semibold text-brand">Reset all</button>
      </div>
      <div className="mt-6">
        <div className="mb-2 text-[15px] font-medium text-ink">Location</div>
        <label className="relative block">
          <select value={city} onChange={(e) => set("city", e.target.value)} className="field appearance-none rounded-xl pr-10">
            <option value="">All Cities</option>{(cities.data ?? []).map((c) => <option key={c}>{c}</option>)}
          </select>
          <ChevronDown size={15} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink-soft" />
        </label>
      </div>
      <div className="mt-6">
        <div className="mb-1.5 text-[15px] font-medium text-ink">Date</div>
        {dates.map((d) => <Radio key={d.id} on={date === d.id} label={d.label} onClick={() => { set("date", d.id); if (d.id !== "custom") { set("dateFrom", null); set("dateTo", null); } }} />)}
        {date === "custom" && (
          <div className="mt-3 space-y-2">
            <div>
              <label className="text-xs text-ink-soft">From</label>
              <input type="date" value={dateFrom} onChange={(e) => set("dateFrom", e.target.value || null)} className="field mt-1 w-full rounded-xl text-sm" />
            </div>
            <div>
              <label className="text-xs text-ink-soft">To</label>
              <input type="date" value={dateTo} onChange={(e) => set("dateTo", e.target.value || null)} className="field mt-1 w-full rounded-xl text-sm" />
            </div>
          </div>
        )}
      </div>
      <div className="mt-6">
        <div className="mb-1.5 text-[15px] font-medium text-ink">Category</div>
        {CATEGORIES.map((c) => <Radio key={c} on={category === c} label={c} onClick={() => set("category", category === c ? null : c)} />)}
      </div>
      <div className="mt-7">
        <div className="flex items-center justify-between"><span className="text-[15px] font-medium text-ink">Price Range</span><span className="font-mono text-sm font-medium text-brand">{minPriceInput.toLocaleString("en-US")} – {price.toLocaleString("en-US")} ETB</span></div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs text-ink-soft">Min (ETB)</label>
            <input type="number" min={0} max={price} step={100} value={minPriceInput} onChange={(e) => setMinPriceInput(Number(e.target.value))} onBlur={() => set("minPrice", String(minPriceInput))} className="field mt-1 w-full rounded-xl text-sm" />
          </div>
          <div>
            <label className="text-xs text-ink-soft">Max (ETB)</label>
            <input type="number" min={minPriceInput} max={MAX} step={100} value={price} onChange={(e) => setPrice(Number(e.target.value))} onBlur={() => set("maxPrice", String(price))} className="field mt-1 w-full rounded-xl text-sm" />
          </div>
        </div>
        <input type="range" min={0} max={MAX} step={100} value={price} onChange={(e) => setPrice(Number(e.target.value))} onMouseUp={() => set("maxPrice", String(price))} onTouchEnd={() => set("maxPrice", String(price))} onKeyUp={() => set("maxPrice", String(price))} className="mt-3 w-full accent-brand" />
        <div className="flex justify-between text-sm text-ink-muted"><span>Free</span><span>5,000+ ETB</span></div>
      </div>
    </aside>
  );

  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-16 pt-14 sm:px-6 md:px-8">
      <h1 className="font-display text-[28px] font-bold leading-none tracking-tight text-ink sm:text-[38px] md:text-[44px]">Explore Events</h1>
      <p className="mt-3 text-[16px] text-ink-soft">Discover upcoming concerts, conferences, exhibitions, and culinary gatherings.</p>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-8">
        <label className="flex w-full max-w-[580px] items-center gap-3 rounded-xl border border-line bg-white px-4 py-3.5 shadow-card">
          <Search size={17} className="text-ink-soft" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by event name, venue, or organizer..." className="w-full bg-transparent text-[16px] outline-none placeholder:text-ink-muted" />
        </label>
        <div className="flex flex-wrap items-center gap-3 text-[15px] text-ink-soft">
          <span>Showing {data?.length ?? 0} events</span>
          <span>Sort by:</span>
          <label className="relative">
            <select value={sort} onChange={(e) => set("sort", e.target.value)} className="appearance-none rounded-xl border border-line bg-white py-2.5 pl-4 pr-10 text-[15px] font-medium text-ink outline-none">
              <option value="popularity">Popularity</option><option value="date">Date</option><option value="price-asc">Price: Low to High</option><option value="price-desc">Price: High to Low</option>
            </select>
            <ChevronDown size={15} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
          </label>
        </div>
      </div>

      {/* Mobile filter toggle */}
      <div className="mt-6 lg:hidden">
        <button onClick={() => setFiltersOpen((v) => !v)} className="rounded-xl border border-line bg-white px-5 py-2.5 text-sm font-semibold text-ink shadow-card">
          {filtersOpen ? "Hide Filters" : "Show Filters"}
        </button>
        {filtersOpen && <div className="mt-4">{filterPanel}</div>}
      </div>

      <div className="mt-6 grid gap-8 lg:mt-10 lg:grid-cols-[278px_1fr]">
        {/* Sidebar: visible on lg+ */}
        <div className="hidden lg:block">{filterPanel}</div>

        <div>
          {error ? <ErrorBox msg={error} onRetry={reload} /> : (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {loading ? <CardSkeletons n={6} /> : data?.length ? data.map((e) => <EventCard key={e.id} e={e} variant="discovery" />) : (
                <div className="col-span-full rounded-2xl border border-dashed border-line bg-white p-12 text-center text-ink-muted">No events match your filters. Try resetting them.</div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
