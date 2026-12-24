import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ArrowUpRight, ChevronDown, Compass, MapPin, QrCode, Search, Ticket, CheckCircle2, LayoutGrid } from "lucide-react";
import { Button, Logo } from "../../components/ui";
import { CardSkeletons, ErrorBox, EventCard, type PublicEvent } from "../../components/public";
import { useApi } from "../../lib/useApi";
import { CATEGORIES, categoryImage, coverFor, formatETB, formatShortDate } from "../../lib/format";

interface Cat { name: string; description: string; count: number }
interface Stats { ticketsSold: number; grossRevenue: number }

function Hero({ featured, popular }: { featured?: PublicEvent; popular: string[] }) {
  const nav = useNavigate();
  const cities = useApi<string[]>("/public/cities");
  const [q, setQ] = useState(""); const [city, setCity] = useState(""); const [cat, setCat] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (q.trim()) p.set("q", q.trim()); if (city) p.set("city", city); if (cat) p.set("category", cat);
    nav(`/events${p.toString() ? `?${p}` : ""}`);
  };
  const d = featured ? new Date(featured.date) : null;
  return (
    <section className="mx-auto grid max-w-[1280px] items-center gap-12 px-4 pb-16 pt-16 sm:px-6 md:px-8 lg:grid-cols-[1.45fr_1fr]">
      <div>
        <h1 className="font-display text-[28px] font-bold leading-[1.05] tracking-tight text-ink sm:text-[40px] lg:text-[56px]">Find Your Next Unforgettable Experience.</h1>
        <p className="mt-6 max-w-[600px] text-base leading-relaxed text-ink-soft sm:text-lg">Discover events worth showing up for. From live music and conferences to creative gatherings and unforgettable experiences.</p>
        <form onSubmit={submit} className="mt-8 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-white p-2 shadow-card">
          <label className="flex min-w-0 flex-1 items-center gap-2 px-3">
            <Search size={15} className="text-ink-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search concerts, events…" className="w-full bg-transparent py-2.5 text-sm outline-none placeholder:text-ink-muted" />
          </label>
          <label className="relative flex w-full items-center gap-2 border-t border-line px-3 text-sm text-ink sm:w-auto sm:border-l sm:border-t-0">
            <MapPin size={14} className="text-ink-muted" />
            <select value={city} onChange={(e) => setCity(e.target.value)} className="w-full appearance-none bg-transparent py-2.5 pr-6 text-[13px] font-medium outline-none sm:w-auto">
              <option value="">All Locations</option>{(cities.data ?? []).map((c) => <option key={c}>{c}</option>)}
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-3 text-ink-muted" />
          </label>
          <label className="relative flex w-full items-center gap-2 border-t border-line px-3 text-sm text-ink sm:w-auto sm:border-l sm:border-t-0">
            <LayoutGrid size={14} className="text-ink-muted" />
            <select value={cat} onChange={(e) => setCat(e.target.value)} className="w-full appearance-none bg-transparent py-2.5 pr-6 text-[13px] font-medium outline-none sm:w-auto">
              <option value="">All Categories</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-3 text-ink-muted" />
          </label>
          <Button type="submit" size="sm" className="w-full px-6 sm:w-auto"><Search size={14} />Search</Button>
        </form>
        {popular.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-ink-soft">Popular right now:</span>
            {popular.map((t) => (
              <Link key={t} to={`/events?category=${encodeURIComponent(t)}`} className="rounded-md border border-line bg-white px-3 py-1.5 font-medium text-ink">{t}</Link>
            ))}
          </div>
        )}
      </div>
      <div className="relative">
        <div className="relative aspect-[1.33/1] overflow-hidden rounded-[28px] bg-navy">
          {featured && <img src={coverFor(featured.id, featured.imageUrl, featured.category)} alt="" className="h-full w-full object-cover" />}
          {featured && <span className="absolute right-5 top-5 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-ink"><i className="h-1.5 w-1.5 rounded-full bg-ok" />{featured.category}</span>}
        </div>
        {featured && d && (
          <Link to={`/events/${featured.id}`} className="absolute -bottom-6 left-4 flex items-center gap-3 rounded-2xl border border-line bg-white p-3 pr-6 shadow-pop">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-soft text-center leading-none">
              <span><span className="block text-[9px] font-bold uppercase text-brand">{d.toLocaleDateString("en-US", { month: "short" })}</span><span className="block font-display text-lg font-bold text-brand">{d.getDate()}</span></span>
            </span>
            <span>
              <span className="block font-display text-[15px] font-semibold text-ink">{featured.title.split(":")[0]}</span>
              <span className="block text-xs text-ink-soft">{featured.location.split(",")[0]} · {featured.remaining} tickets left</span>
            </span>
          </Link>
        )}
      </div>
    </section>
  );
}

const SectionHead = ({ title, sub, link }: { title: string; sub: string; link?: { to: string; label: string; icon?: "arrow" | "trend" } }) => (
  <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h2 className="font-display text-[26px] font-bold text-ink sm:text-[32px]">{title}</h2>
      <p className="mt-1.5 text-[15px] text-ink-soft">{sub}</p>
    </div>
    {link && <Link to={link.to} className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-brand">{link.label}{link.icon === "trend" ? <ArrowUpRight size={15} /> : <ArrowRight size={15} />}</Link>}
  </div>
);

const claimTone = (label?: string | null) =>
  label?.includes("Claimed") ? "bg-warn-soft text-warn" : label === "Selling Fast" ? "bg-ok-soft text-ok" : "bg-brand-soft text-brand-dark";

export default function Landing() {
  const featured = useApi<PublicEvent[]>("/public/featured");
  const cats = useApi<Cat[]>("/public/categories");
  const trending = useApi<PublicEvent[]>("/public/trending");
  const stats = useApi<Stats>("/public/stats");
  // "Popular right now" = categories that currently have the most upcoming events (from the API)
  const popular = (cats.data ?? []).filter((c) => c.count > 0).sort((a, b) => b.count - a.count).slice(0, 3).map((c) => c.name);
  const steps = [
    { icon: Compass, title: "Discover", text: "Find events that match your interests." },
    { icon: Ticket, title: "Book", text: "Select your ticket and complete checkout." },
    { icon: QrCode, title: "Attend", text: "Receive your digital QR ticket and scan it at the entrance." },
  ];

  return (
    <div>
      <Hero featured={featured.data?.[0]} popular={popular} />

      <section className="border-t border-line bg-white py-16">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 md:px-8">
          <SectionHead title="Featured Events" sub="Handpicked upcoming events across Ethiopia." link={{ to: "/events", label: "View All Events" }} />
          {featured.error ? <ErrorBox msg={featured.error} onRetry={featured.reload} /> : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {featured.loading ? <CardSkeletons /> : featured.data?.length ? featured.data.map((e) => <EventCard key={e.id} e={e} />) : <p className="col-span-full text-ink-muted">No upcoming events yet - check back soon.</p>}
            </div>
          )}
        </div>
      </section>

      <section className="border-t border-line py-16">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 md:px-8">
          <SectionHead title="Explore by Category" sub="Browse curated gatherings across eight distinct cultural and professional disciplines." />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {(cats.data ?? CATEGORIES.map((name) => ({ name, description: "", count: 0 }))).map((c) => (
              <Link key={c.name} to={`/events?category=${encodeURIComponent(c.name)}`} className="card group overflow-hidden rounded-[20px] transition hover:shadow-pop">
                <div className="aspect-[4/3] overflow-hidden bg-gray-100"><img src={categoryImage(c.name)} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /></div>
                <div className="px-5 py-4"><div className="font-display text-[17px] font-semibold text-ink">{c.name}</div><div className="mt-0.5 text-xs text-ink-soft">{cats.data ? `${c.count} upcoming events` : "\u00a0"}</div></div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-line bg-white py-16">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 md:px-8">
          <SectionHead title="Trending Now" sub="Upcoming events with the most tickets booked." link={{ to: "/events?sort=popularity", label: "Explore Trending", icon: "trend" }} />
          {trending.error ? <ErrorBox msg={trending.error} onRetry={trending.reload} /> : (
            <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-3">
              {trending.loading ? <CardSkeletons n={3} /> : trending.data?.map((e) => (
                <Link key={e.id} to={`/events/${e.id}`} className="card group rounded-[20px] p-3.5 transition hover:shadow-pop">
                  <div className="aspect-[1.55/1] overflow-hidden rounded-2xl bg-navy"><img src={coverFor(e.id, e.imageUrl, e.category)} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /></div>
                  <div className="px-2 pb-2 pt-4">
                    <div className="flex items-center justify-between">
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${claimTone(e.label)}`}>{e.label}</span>
                      <span className="font-mono text-xs text-ink-soft">{formatShortDate(e.date)}</span>
                    </div>
                    <h3 className="mt-3 font-display text-[17px] font-semibold leading-snug text-ink sm:text-[19px]">{e.title}</h3>
                    <p className="mt-1 text-xs text-ink-soft">{e.location} · {new Date(e.date).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</p>
                    <div className="mt-4 flex items-center justify-between text-sm"><span className="font-semibold text-ink">{formatETB(e.price)}</span><span className="font-medium text-brand">Get Tickets</span></div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="border-t border-line py-16">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 md:px-8">
          <SectionHead title="How It Works" sub="From discovery to venue entry in three effortless steps." />
          <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-3">
            {steps.map((s) => (
              <div key={s.title} className="rounded-[20px] border border-line bg-surface-alt p-6">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-brand"><s.icon size={18} /></span>
                <h3 className="mt-10 font-display text-xl font-semibold text-ink">{s.title}</h3>
                <p className="mt-2 text-sm text-ink-soft">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#10121b] py-20">
        <div className="mx-auto grid max-w-[1280px] items-center gap-10 px-4 sm:px-6 md:px-8 md:grid-cols-2">
          <div>
            <h2 className="font-display text-[32px] font-bold leading-tight text-white sm:text-[44px]">Bring Your Event to Life.</h2>
            <p className="mt-4 text-base text-gray-300 sm:text-lg">Create, manage and sell tickets for your next event, all in one place.</p>
            <Link to="/organizer/events/new"><Button className="mt-8">Start Organizing <ArrowRight size={16} /></Button></Link>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-7">
            <div className="flex items-center justify-between text-xs"><span className="text-gray-300">Live Event Performance</span><span className="inline-flex items-center gap-1.5 font-semibold text-indigo-300"><i className="h-1.5 w-1.5 rounded-full bg-indigo-400" />Real-time</span></div>
            <div className="mt-6 grid grid-cols-2 gap-6">
              <div><div className="text-xs text-gray-400">Tickets Sold</div><div className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">{(stats.data?.ticketsSold ?? 0).toLocaleString("en-US")}</div></div>
              <div><div className="text-xs text-gray-400">Gross Revenue</div><div className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">{formatETB(stats.data?.grossRevenue ?? 0)}</div></div>
            </div>
            <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-gray-400">QR door check-in for every ticket<CheckCircle2 size={16} className="text-indigo-400" /></div>
          </div>
        </div>
      </section>

      <footer className="bg-white">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 md:px-8 py-10">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <Logo size={32} />
            <nav className="flex flex-wrap gap-4 text-sm text-ink-soft sm:gap-7">
              <Link to="/about">About</Link><Link to="/contact">Contact</Link><Link to="/help">Help Center</Link><Link to="/terms">Terms and Conditions</Link><Link to="/privacy">Privacy Policy</Link>
            </nav>
            <div className="flex gap-4 text-ink-soft">
              <a href="https://x.com" aria-label="X"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg></a>
              <a href="https://instagram.com" aria-label="Instagram"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/></svg></a>
              <a href="https://linkedin.com" aria-label="LinkedIn"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2zM4 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"/></svg></a>
            </div>
          </div>
          <div className="mt-8 border-t border-line pt-6 text-sm text-ink-soft">© 2026 MELA. All rights reserved.</div>
        </div>
      </footer>
    </div>
  );
}
