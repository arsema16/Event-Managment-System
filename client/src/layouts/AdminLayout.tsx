import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../lib/api";
import { useAuth } from "../lib/authContext";
import { BarChart3, Bell, CalendarCheck, LineChart, Banknote, ShieldCheck, Settings, Store, Users, LogOut, Home } from "lucide-react";
import DashboardLayout, { type NavItem } from "./DashboardLayout";

const items: NavItem[] = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/admin", label: "Platform Overview", icon: LineChart, end: true },
  { to: "/admin/users", label: "User Management", icon: Users },
  { to: "/admin/organizers", label: "Organizer Management", icon: Store },
  { to: "/admin/events", label: "All Events", icon: CalendarCheck },
  { to: "/admin/approval", label: "Event Approval", icon: ShieldCheck },
  { to: "/admin/transactions", label: "Transactions", icon: Banknote },
  { to: "/admin/reports", label: "Reports & Analytics", icon: BarChart3 },
  { to: "/admin/notifications", label: "Notifications", icon: Bell },
  { to: "/admin/settings", label: "Settings", icon: Settings },
];

/** Live API status from GET /api/health (shown in the sidebar footer). */
function useApiStatus() {
  const [status, setStatus] = useState<"checking" | "online" | "offline">("checking");
  useEffect(() => {
    let alive = true;
    const check = () => API.get("/health").then((r) => alive && setStatus(r.data?.ok ? "online" : "offline")).catch(() => alive && setStatus("offline"));
    check();
    const t = setInterval(check, 60000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  return status;
}

export default function AdminLayout() {
  const status = useApiStatus();
  const { user, logout } = useAuth();
  const nav = useNavigate();

  const handleLogout = () => { logout(); nav("/login"); };

  return (
    <DashboardLayout theme="dark" suffix="Admin" items={items} footer={
      <div className="space-y-3 px-2">
        <div className="text-sm"><div className="font-medium text-white">{user?.name || "Admin"}</div><div className="truncate text-xs text-gray-400">{user?.email}</div></div>
        <div className="text-sm"><div className="font-medium text-white">Platform Operations</div><div className="text-gray-400">{status === "online" ? "API online" : status === "offline" ? "API unreachable" : "Checking API…"}</div></div>
        <button onClick={handleLogout} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-gray-400 transition hover:bg-white/10 hover:text-white">
          <LogOut size={16} /> Sign out
        </button>
      </div>} />
  );
}
