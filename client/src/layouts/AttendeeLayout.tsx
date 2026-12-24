import { useNavigate } from "react-router-dom";
import { Home, LayoutDashboard, Ticket, CalendarDays, Heart, Users, Receipt, UserRound, Bell, LogOut } from "lucide-react";
import DashboardLayout, { type NavItem } from "./DashboardLayout";
import { useAuth } from "../lib/authContext";
import { Avatar } from "../components/attendee";
// Order taken from the Figma attendee screens (Booking History frame shows the complete list).
const allItems: NavItem[] = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/attendee", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/attendee/tickets", label: "My Tickets", icon: Ticket },
  { to: "/attendee/history", label: "Booking History", icon: Receipt },
  { to: "/attendee/upcoming", label: "Upcoming Events", icon: CalendarDays },
  { to: "/attendee/saved", label: "Saved Events", icon: Heart },
  { to: "/attendee/following", label: "Following", icon: Users },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/attendee/profile", label: "Profile Settings", icon: UserRound },
];

function Footer() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <div className="flex items-center gap-3 px-1">
      <Avatar name={user?.name} src={user?.avatarUrl} size={48} />
      <div className="min-w-0 flex-1 leading-tight">
        <div className="truncate text-[15px] font-medium text-ink">{user?.name}</div>
        <div className="text-[15px] text-ink-soft">Attendee</div>
      </div>
      <button aria-label="Sign out" onClick={() => { logout(); nav("/login"); }} className="rounded-lg p-2 text-ink-soft hover:bg-surface-alt hover:text-ink"><LogOut size={20} /></button>
    </div>
  );
}


export default function AttendeeLayout() {
  const items = allItems;
  return <DashboardLayout theme="light" suffix="" items={items} footer={<Footer />} />;
}
