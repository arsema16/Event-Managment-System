import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Compass, Megaphone } from "lucide-react";
import { Button, PageHeader } from "../ui";
import { useAuth } from "../../lib/authContext";

/** Top-right action buttons shown on the attendee screens. */
export function AttendeeHeader({ title, subtitle, cta }: { title: string; subtitle: string; cta?: { to: string; label: string } }) {
  const { user } = useAuth();
  return (
    <PageHeader title={title} subtitle={subtitle} actions={<>
      {user?.role === "organizer" && (
        <Link to="/organizer"><Button variant="ghost" className="!py-3 w-full sm:w-auto"><Megaphone size={18} />Organizer View</Button></Link>
      )}
      <Link to={cta?.to ?? "/events"} className="w-full sm:w-auto"><Button className="w-full sm:w-auto"><Compass size={18} />{cta?.label ?? "Explore Events"}</Button></Link>
    </>} />
  );
}

export function Avatar({ name, src, size = 48 }: { name?: string; src?: string | null; size?: number }) {
  if (src) return <img src={src} alt={name} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  const initials = (name || "?").split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return <span className="grid shrink-0 place-items-center rounded-full bg-brand-soft font-semibold text-brand-dark" style={{ width: size, height: size, fontSize: size * 0.36 }}>{initials}</span>;
}

export function State({ loading, error, children }: { loading: boolean; error: string; children: ReactNode }) {
  if (loading) return <div className="py-16 text-center text-ink-muted">Loading…</div>;
  if (error) return <div className="rounded-2xl border border-bad/20 bg-bad-soft p-6 text-bad">{error}</div>;
  return <>{children}</>;
}

export interface TicketItem {
  id: string; ticketCode: string; quantity: number; tier: string; totalAmount: number; status: string; active: boolean; bookingRef: string;
  event: { id: string; title: string; date: string; location: string; city: string; imageUrl: string | null; price: number; doorsOpen: string | null };
}
