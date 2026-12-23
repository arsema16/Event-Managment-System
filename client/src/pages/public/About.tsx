import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useApi } from "../../lib/useApi";

interface Credit { file: string; title: string; author: string; license: string; url: string; cropped?: boolean }

function Credits() {
  const [rows, setRows] = useState<Credit[]>([]);
  useEffect(() => {
    fetch("/ethiopia/credits.json").then((r) => (r.ok ? r.json() : [])).then((j) => setRows(Array.isArray(j) ? j : [])).catch(() => setRows([]));
  }, []);
  return (
    <section id="credits" className="bg-white py-14">
      <div className="mx-auto max-w-[1280px] px-8">
        <div className="font-mono text-sm font-medium uppercase tracking-wider text-brand">Image credits</div>
        <h2 className="mt-2 font-display text-[28px] font-bold text-ink">Photographs of Ethiopia</h2>
        <p className="mt-2 max-w-[720px] text-[15px] text-ink-soft">The photographs on MELA come from Wikimedia Commons and are used under their free licences. Thank you to the photographers.</p>
        <ul className="mt-6 grid gap-x-8 gap-y-2 text-[13px] text-ink-soft md:grid-cols-2">
          {rows.map((r) => (
            <li key={r.file}><a href={r.url} target="_blank" rel="noreferrer" className="font-medium text-brand">{r.title}</a> · {r.author} · {r.license}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function About() {
  const stats = useApi<{ attendees: number; verifiedOrganizers: number }>("/public/stats");
  const cards = [
    { k: "Our mission", t: "Zero-Friction Gatherings", d: "Eliminate paper tickets, manual spreadsheets, and entry bottlenecks with digital-first infrastructure tailored for local payment rails." },
    { k: "Verified trust", t: "Moderated Marketplace", d: "Every organizer and event listing undergoes platform verification before ticket sales open, protecting attendees from counterfeit passes." },
    { k: "Community", t: stats.data ? `${stats.data.attendees.toLocaleString("en-US")} Registered Attendees` : "Growing Community", d: stats.data ? `${stats.data.verifiedOrganizers.toLocaleString("en-US")} verified organizers selling tickets with local payment options and QR gate scanning.` : "Verified organizers selling tickets with local payment options and QR gate scanning." },
  ];
  return (
    <div>
      <section className="bg-white">
        <div className="mx-auto grid max-w-[1280px] items-center gap-12 px-8 py-16 lg:grid-cols-[1fr_486px]">
          <div>
            <span className="inline-block rounded-lg bg-brand-soft px-3 py-1.5 font-mono text-xs font-medium uppercase tracking-wider text-[#2b1fa8]">Discover · Connect · Experience</span>
            <h1 className="mt-5 font-display text-[44px] font-bold leading-[1.08] tracking-tight text-ink">Built for Live Experiences Across Ethiopia.</h1>
            <p className="mt-6 max-w-[660px] text-[19px] leading-relaxed text-ink-soft">MELA connects curious attendees with verified event organizers—combining curated discovery, Ethiopian Birr (ETB) payments, and QR gate entry in one cohesive platform.</p>
            <div className="mt-8 flex gap-3">
              <Link to="/events" className="rounded-xl bg-brand px-6 py-3.5 font-semibold text-white hover:bg-brand-dark">Explore Events</Link>
              <Link to="/contact" className="rounded-xl border border-line bg-surface-alt px-6 py-3.5 font-semibold text-ink">Contact Us</Link>
            </div>
          </div>
          <div className="aspect-[1.34/1] overflow-hidden rounded-[28px] bg-navy shadow-card">
            <img src="/ethiopia/meskel-square.jpg" alt="Meskel Square, Addis Ababa" className="h-full w-full object-cover" />
          </div>
        </div>
      </section>
      <section className="border-y border-line bg-surface-alt py-14">
        <div className="mx-auto grid max-w-[1280px] gap-6 px-8 md:grid-cols-3">
          {cards.map((c) => (
            <div key={c.k} className="rounded-[24px] border border-line bg-white p-8">
              <div className="font-mono text-sm font-medium uppercase text-brand">{c.k}</div>
              <h2 className="mt-4 font-display text-[24px] font-bold leading-tight text-ink">{c.t}</h2>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{c.d}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="bg-[#10121b] py-16">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-8 px-8">
          <div className="max-w-[760px]">
            <div className="font-mono text-sm font-medium uppercase tracking-wider text-indigo-300">Three connected roles</div>
            <h2 className="mt-3 font-display text-[33px] font-bold leading-tight text-white">Attendees, Organizers &amp; Platform Admins</h2>
            <p className="mt-3 max-w-[640px] text-[18px] text-gray-400">Explore how MELA powers discovery, ticket creation, gate scanning, and platform-wide reporting.</p>
          </div>
          <div className="flex gap-3">
            <Link to="/how-it-works" className="rounded-xl bg-brand px-6 py-3.5 font-semibold text-white hover:bg-brand-dark">See How It Works</Link>
            <Link to="/contact" className="rounded-xl border border-white/20 px-6 py-3.5 font-semibold text-white hover:bg-white/10">Get in Touch</Link>
          </div>
        </div>
      </section>
      <Credits />
    </div>
  );
}
