import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";

const UPDATED = "December 2026";

function DocPage({ kicker, title, intro, children }: { kicker: string; title: string; intro: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-[860px] px-8 pb-20 pt-14">
      <div className="font-mono text-sm font-medium uppercase tracking-wider text-brand">{kicker}</div>
      <h1 className="mt-2 font-display text-[40px] font-bold leading-tight tracking-tight text-ink">{title}</h1>
      <p className="mt-3 text-[16px] leading-relaxed text-ink-soft">{intro}</p>
      <div className="mt-8 space-y-8 border-t border-line pt-8">{children}</div>
    </div>
  );
}
const Sec = ({ h, children }: { h: string; children: ReactNode }) => (
  <section><h2 className="font-display text-[22px] font-semibold text-ink">{h}</h2><div className="mt-2 space-y-3 text-[15px] leading-relaxed text-ink-soft">{children}</div></section>
);

const faqs: { q: string; a: string }[] = [
  { q: "How do I buy a ticket?", a: "Open an event, choose a ticket type and quantity, then continue to checkout. You pay in Ethiopian Birr (ETB) on Chapa's secure page. Your QR ticket appears under My Tickets and is also sent by e-mail." },
  { q: "Which payment methods can I use?", a: "Payments are processed by Chapa in ETB. The methods you see at checkout (for example Telebirr, CBE Birr or card) depend on what Chapa has enabled." },
  { q: "I paid but I cannot see my ticket.", a: "Open My Tickets and refresh after a minute - confirmation arrives once Chapa reports the payment. If it still does not appear, contact us with your Chapa reference or the transaction number shown at checkout." },
  { q: "How do I get into the venue?", a: "Show the QR code from My Tickets (or the e-mail) at the gate. Each code can be scanned once." },
  { q: "Can I get a refund?", a: "Refund rules are set by each organizer. If an event is cancelled, contact us and the organizer through the Contact page." },
  { q: "How do I list my own event?", a: "Register as an organizer, complete your profile, then create an event with its ticket types. Every event is reviewed by our team before it goes on sale." },
  { q: "I forgot my password.", a: "Use Forgot password on the login page. We e-mail you a reset link." },
];

export function HelpCenter() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <DocPage kicker="Support" title="Help Center" intro="Answers to common questions about tickets, payments and organizing events on MELA.">
      <div className="space-y-3">
        {faqs.map((f, i) => (
          <div key={f.q} className="rounded-2xl border border-line bg-surface-alt">
            <button onClick={() => setOpen(open === i ? null : i)} className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left font-display text-[17px] font-semibold text-ink">
              {f.q}<ChevronDown size={18} className={`shrink-0 transition ${open === i ? "rotate-180" : ""}`} />
            </button>
            {open === i && <p className="px-6 pb-5 text-[15px] leading-relaxed text-ink-soft">{f.a}</p>}
          </div>
        ))}
      </div>
      <p className="text-[15px] text-ink-soft">Still stuck? <Link to="/contact" className="font-semibold text-brand">Contact us</Link>. See also <Link to="/how-it-works" className="font-semibold text-brand">How it works</Link>, <Link to="/terms" className="font-semibold text-brand">Terms</Link> and <Link to="/privacy" className="font-semibold text-brand">Privacy</Link>.</p>
    </DocPage>
  );
}

export function Terms() {
  return (
    <DocPage kicker="Legal" title="Terms and Conditions" intro={`Last updated ${UPDATED}. These terms describe how MELA, an event ticketing platform for Ethiopia, may be used. They are a working draft for this project and should be reviewed by a lawyer before commercial launch.`}>
      <Sec h="1. Using MELA"><p>You must provide accurate information when you register and keep your password private. You are responsible for activity on your account. We may suspend accounts that break these terms or the law.</p></Sec>
      <Sec h="2. Tickets and payments"><p>All prices are shown in Ethiopian Birr (ETB). Payments are processed by Chapa; MELA does not store your card or mobile-money credentials. A ticket is valid only after payment is confirmed. A platform fee shown at checkout is added to the ticket price.</p><p>Each QR ticket can be scanned once. Do not resell tickets in a way that breaks the organizer's rules or the law.</p></Sec>
      <Sec h="3. Organizers"><p>Organizers are responsible for the accuracy of their event information, for running the event as described and for their own refund policy and taxes. Events are reviewed before they go on sale, and MELA may remove or flag listings that are misleading or unsafe.</p></Sec>
      <Sec h="4. Cancellations and refunds"><p>If an organizer cancels an event, attendees should be refunded according to the organizer's policy. Contact us through the Contact page if you need help with a refund.</p></Sec>
      <Sec h="5. Acceptable use"><p>Do not misuse the service, attempt to access other accounts, interfere with ticket scanning or upload unlawful content.</p></Sec>
      <Sec h="6. Liability"><p>MELA provides the platform as is. Events are run by independent organizers, and we are not responsible for how an event is run. To the extent allowed by Ethiopian law, our liability is limited to the amount you paid for the affected ticket.</p></Sec>
      <Sec h="7. Changes and contact"><p>We may update these terms and will show the date above. Questions? Use the <Link to="/contact" className="font-semibold text-brand">Contact page</Link>.</p></Sec>
    </DocPage>
  );
}

export function Privacy() {
  return (
    <DocPage kicker="Legal" title="Privacy Policy" intro={`Last updated ${UPDATED}. This explains what personal data MELA collects and why. It is a working draft for this project and should be reviewed before commercial launch.`}>
      <Sec h="What we collect"><p>Account details (name, e-mail, phone number, city), your bookings and tickets, and for organizers business details such as organization name, TIN and payout method. We also record basic technical logs needed to run and secure the service.</p></Sec>
      <Sec h="How we use it"><p>To create your account, process orders, deliver tickets by e-mail and SMS, verify tickets at the gate, prevent fraud and answer your messages. Notification preferences can be changed in your profile settings.</p></Sec>
      <Sec h="Who we share it with"><p>Payments are handled by Chapa, which receives the details needed to process a payment. E-mail and SMS providers receive your address or number only to deliver messages. Organizers see the name and e-mail of people who bought tickets to their events. We do not sell personal data.</p></Sec>
      <Sec h="Security and retention"><p>Passwords are stored hashed and connections use HTTPS in production. We keep booking records as long as needed for accounting and dispute handling, and delete or anonymize other data on request where the law allows.</p></Sec>
      <Sec h="Your choices"><p>You can update your profile, change notification preferences or ask us to delete your account through the <Link to="/contact" className="font-semibold text-brand">Contact page</Link>.</p></Sec>
    </DocPage>
  );
}
