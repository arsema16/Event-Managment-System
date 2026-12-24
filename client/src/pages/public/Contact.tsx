import { useState, type FormEvent } from "react";
import { CheckCircle2, ChevronDown, Clock, Mail, MapPin, Phone, TriangleAlert } from "lucide-react";
import API, { errMsg } from "../../lib/api";
import { useAuth } from "../../lib/authContext";
import { Button } from "../../components/ui";

const topics = ["Ticket & Payment Support (ETB)", "Organizer Onboarding", "Event Listing & Approval", "Partnerships", "General"];

export default function Contact() {
  const { user } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [topic, setTopic] = useState(topics[0]);
  const [message, setMessage] = useState("");
  const [state, setState] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setState(null);
    try {
      await API.post("/public/contact", { name, email, topic, message });
      setState({ kind: "ok", text: "Thanks - your message has been sent. We will get back to you by email." });
      setMessage("");
    } catch (err) { setState({ kind: "err", text: errMsg(err, "We couldn't send your message. Please try again.") }); }
    finally { setBusy(false); }
  };
  const channels = [
    { icon: Mail, t: "Email Support", d: "support@mela.et (placeholder address)" },
    { icon: Phone, t: "Phone Support", d: "Phone line coming soon - please use email" },
    { icon: MapPin, t: "Headquarters", d: "Bole Road, Addis Ababa, Ethiopia" },
    { icon: Clock, t: "Time Zone", d: "East Africa Time (EAT, UTC+3)" },
  ];
  const Req = () => <span className="text-bad"> *</span>;
  return (
    <div className="mx-auto max-w-[1152px] px-4 pb-16 pt-14 sm:px-6 md:px-8">
      <div className="font-mono text-sm font-medium uppercase tracking-wider text-brand">Support &amp; Partnerships</div>
      <h1 className="mt-2 font-display text-[32px] font-bold leading-none tracking-tight text-ink sm:text-[44px]">Contact MELA</h1>
      <p className="mt-3 text-[15px] text-ink-soft">Need help with a ticket, ETB payout, or organizer onboarding? Send us a message and we will reply by email.</p>
      <div className="mt-8 border-t border-line pt-8" />

      <div className="grid items-start gap-7 lg:grid-cols-[1fr_434px]">
        <form onSubmit={submit} className="card rounded-[28px] p-5 sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-[22px] font-semibold text-ink sm:text-[24px]">Send a Message</h2>
          </div>
          {state && (
            <div role="status" className={`mt-4 flex items-start gap-2 rounded-xl p-3.5 text-sm ${state.kind === "ok" ? "bg-ok-soft text-ok" : "bg-bad-soft text-bad"}`}>
              {state.kind === "ok" ? <CheckCircle2 size={16} className="mt-0.5" /> : <TriangleAlert size={16} className="mt-0.5" />}{state.text}
            </div>
          )}
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div><label className="label !text-[13px]">Full Name<Req /></label><input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Abebe Bikila" className="field !py-2.5" /></div>
            <div><label className="label !text-[13px]">Email Address<Req /></label><input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="abebe@example.et" className="field !py-2.5" /></div>
          </div>
          <div className="mt-5"><label className="label !text-[13px]">Subject<Req /></label>
            <div className="relative"><select value={topic} onChange={(e) => setTopic(e.target.value)} className="field appearance-none !py-2.5 pr-10">{topics.map((t) => <option key={t}>{t}</option>)}</select><ChevronDown size={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink-soft" /></div></div>
          <div className="mt-5"><label className="label !text-[13px]">Message<Req /></label>
            <textarea required rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Describe how our team can help..." className="field h-[114px] resize-none" /></div>
          <Button type="submit" disabled={busy} className="mt-6 !px-6 !py-2.5">{busy ? "Sending…" : "Send Message"}</Button>
        </form>

        <aside className="card rounded-[28px] p-5 sm:p-8">
          <h2 className="font-display text-[20px] font-semibold text-ink sm:text-[22px]">Support Channels</h2>
          <div className="mt-6 space-y-6">
            {channels.map((c) => (
              <div key={c.t} className="flex gap-3"><c.icon size={17} className="mt-0.5 shrink-0 text-brand" /><div><div className="text-[14px] font-medium text-ink">{c.t}</div><div className="text-[13px] text-ink-soft">{c.d}</div></div></div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
