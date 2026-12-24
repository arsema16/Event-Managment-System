import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Home, LayoutDashboard, Ticket, CalendarDays, Heart, Users, Receipt, UserRound, Bell, LogOut } from "lucide-react";
import DashboardLayout, { type NavItem } from "./DashboardLayout";
import { useAuth } from "../lib/authContext";
import { Logo } from "../components/ui";
import { Avatar } from "../components/attendee";
import API from "../lib/api";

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

/** Notification Center uses the top-navigation shell from the Figma export. */
function TopNavShell() {
  const [unread, setUnread] = useState(0);
  const loc = useLocation();
  useEffect(() => {
    API.get("/attendee/notifications").then((r) => setUnread(r.data?.counts?.unread ?? 0)).catch(() => {});
  }, [loc.key]);
  useEffect(() => {
    const h = (e: Event) => setUnread((e as CustomEvent<number>).detail);
    window.addEventListener("mela:unread", h);
    return () => window.removeEventListener("mela:unread", h);
  }, []);
  const link = "text-[15px] font-medium text-ink-soft hover:text-ink";
  return (
    <div className="min-h-screen bg-surface-alt">
      <header className="flex h-[72px] items-center justify-between border-b border-line bg-white px-8">
        <Logo size={36} />
        <nav className="flex items-center gap-10">
          <NavLink to="/attendee" className={link}>Attendee</NavLink>
          <NavLink to="/organizer" className={link}>Organizer</NavLink>
          <NavLink to="/admin" className={link}>Admin</NavLink>
          <NavLink to="/notifications" className={({ isActive }) => `text-[15px] font-medium ${isActive ? "text-brand" : "text-ink-soft"}`}>Notifications</NavLink>
        </nav>
        <Link to="/notifications" aria-label="Notifications" className="relative grid h-9 w-9 place-items-center rounded-full bg-brand-soft text-brand">
          <Bell size={18} />
          {unread > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">{unread}</span>}
        </Link>
      </header>
      <main className="mx-auto max-w-[880px] px-6 py-10"><Outlet /></main>
    </div>
  );
}

export default function AttendeeLayout() {
  const { pathname } = useLocation();
  if (pathname.startsWith("/notifications")) return <TopNavShell />;
  const items = allItems; // every attendee page stays reachable (the design only shows the full list on Booking History)
  return <DashboardLayout theme="light" suffix="" items={items} footer={<Footer />} />;
}
