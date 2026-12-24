import { useState } from "react";
import { Link } from "react-router-dom";
import { BadgeCheck, BarChart3, Banknote, Compass, Megaphone, PencilRuler, QrCode } from "lucide-react";

const flows = {
  attendees: [
    { icon: Compass, title: "Discover Events", text: "Browse curated concerts, tech summits, art shows, and culinary pop-ups filtered by category, date, and ETB price." },
    { icon: Banknote, title: "Pay in ETB", text: "Select General, VIP, or Early Bird passes and check out securely with Telebirr, CBE Birr, or Chapa." },
    { icon: QrCode, title: "Get Your QR Pass", text: "Receive an encrypted digital ticket immediately in your MELA wallet and inbox—ready offline or online." },
    { icon: BadgeCheck, title: "Scan & Enter", text: "Show your QR pass at the venue gate for instant verification and zero-queue entry." },
  ],
  organizers: [
    { icon: PencilRuler, title: "Create Your Event", text: "Set up your listing with photos, venue, schedule and ticket tiers in a few minutes." },
    { icon: BadgeCheck, title: "Get Approved", text: "Our team reviews every listing and organizer before ticket sales open, protecting attendees." },
    { icon: Megaphone, title: "Sell Tickets", text: "Sell General, VIP and Early Bird passes in ETB with Telebirr, CBE Birr, or Chapa checkout." },
    { icon: BarChart3, title: "Scan & Get Paid", text: "Check guests in with the QR gate scanner and track sales and payouts in real time." },
  ],
};
const faqs = [
  { q: "Which payment methods are supported on MELA?", a: "All ticket purchases are processed in Ethiopian Birr (ETB) via Telebirr, CBE Birr, and Chapa with instant booking confirmation." },
  { q: "How do I access my ticket at the venue?", a: "Open the ticket from My Tickets (or the email we send) and show the QR code at the gate. It works offline once loaded, and each code can only be scanned once." },
  { q: "How long does organizer event approval take?", a: "Every event is reviewed by our team before it goes live. You will get a notification as soon as your event is approved or if changes are needed." },
];

export default function HowItWorks() {
  const [tab, setTab] = useState<"attendees" | "organizers">("attendees");
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div>
      <section className="bg-white pb-14 pt-16 text-center">
        <span className="rounded-full bg-brand-soft px-4 py-1.5 font-mono text-xs font-medium uppercase tracking-wider text-[#2b1fa8]">Platform guide</span>
        <h1 className="mx-auto mt-6 max-w-[860px] px-4 font-display text-[28px] font-bold leading-[1.1] tracking-tight text-ink sm:px-6 sm:text-[36px] md:text-[44px]">From Discovery to Venue Entry in Seconds</h1>
        <p className="mx-auto mt-5 max-w-[740px] px-4 text-base leading-relaxed text-ink-soft sm:px-6 sm:text-lg">Whether you are booking a weekend concert in Ethiopian Birr or managing a 2,000-person summit, MELA keeps every step fast, verified, and transparent.</p>
        <div className="mx-auto mt-8 inline-flex rounded-2xl border border-line bg-surface-alt p-1.5">
          {(["attendees", "organizers"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`rounded-xl px-5 py-2.5 text-sm font-semibold ${tab === t ? "bg-brand text-white" : "text-ink-soft"}`}>{t === "attendees" ? "For Attendees" : "For Organizers"}</button>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-surface-alt py-14">
        <div className="mx-auto grid max-w-[1280px] gap-5 px-4 sm:px-6 md:px-8 sm:grid-cols-2 lg:grid-cols-4">
          {flows[tab].map((s, i) => (
            <div key={s.title} className="rounded-[20px] border border-line bg-white p-6">
              <div className="flex items-start justify-between">
                <span className={`grid h-10 w-10 place-items-center rounded-xl ${i === 3 ? "bg-ok-soft text-ok" : "bg-brand-soft text-brand"}`}><s.icon size={18} /></span>
                <span className="font-mono text-sm text-ink-soft">{String(i + 1).padStart(2, "0")}</span>
              </div>
              <h3 className="mt-6 font-display text-[21px] font-semibold text-ink">{s.title}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white py-16">
        <h2 className="text-center font-display text-[28px] font-bold text-ink sm:text-[32px]">Frequently Asked Questions</h2>
        <div className="mx-auto mt-10 max-w-[828px] space-y-3 px-4 sm:px-6">
          {faqs.map((f, i) => (
            <div key={f.q} className="rounded-2xl border border-line bg-surface-alt">
              <button onClick={() => setOpen(open === i ? null : i)} className="w-full px-5 py-5 text-left font-display text-[15px] font-semibold text-ink sm:px-8 sm:text-[17px]">{f.q}</button>
              {open === i && <p className="-mt-2 px-5 pb-5 text-[15px] leading-relaxed text-ink-soft sm:px-8">{f.a}</p>}
            </div>
          ))}
        </div>
      </section>

      <section className="bg-[#10121b] py-20 text-center">
        <h2 className="px-4 font-display text-[28px] font-bold text-white sm:text-[34px]">Ready to experience MELA?</h2>
        <p className="mt-3 px-4 text-base text-gray-400 sm:text-lg">Explore upcoming events or launch your own event page in minutes.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3 px-4">
          <Link to="/events" className="rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white hover:bg-brand-dark">Explore Events</Link>
          <Link to="/organizer/events/new" className="rounded-xl border border-white/20 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10">Create an Event</Link>
        </div>
      </section>
    </div>
  );
}
