import { Link } from "react-router-dom";
import { LayoutDashboard, CalendarDays, PlusCircle, Ticket, Users, Receipt, Settings, ScanLine } from "lucide-react";
import DashboardLayout, { type NavItem } from "./DashboardLayout";
import { useAuth } from "../lib/authContext";

const items: NavItem[] = [
  { to: "/organizer", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/organizer/events", label: "My Events", icon: CalendarDays, end: true },
  { to: "/organizer/events/new", label: "Create Event", icon: PlusCircle },
  { to: "/organizer/tickets", label: "Ticket Setup", icon: Ticket },
  { to: "/organizer/attendees", label: "Attendees", icon: Users },
  { to: "/organizer/sales", label: "Sales & Revenue", icon: Receipt },
  { to: "/organizer/settings", label: "Settings", icon: Settings },
];

export default function OrganizerLayout() {
  const { user } = useAuth();
  return (
    <DashboardLayout theme="light" suffix="" subtitle="Organizer Studio" items={items} footer={
      <div className="space-y-4">
        <Link to="/organizer/scanner" className="flex items-center justify-center gap-2 rounded-xl border border-line bg-surface-alt py-3 text-[15px] font-semibold text-ink hover:bg-white"><ScanLine size={18} className="text-brand" />QR Gate Scanner</Link>
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-full bg-brand-soft font-bold text-brand">{(user?.orgName || user?.name || "?").slice(0, 1)}</div>
          <div><div className="text-[15px] font-semibold text-ink">{user?.orgName || user?.name}</div><div className="text-sm text-ink-soft">{user?.kycStatus === "verified" ? "Verified Organizer" : "Organizer"}</div></div>
        </div>
      </div>} />
  );
}
