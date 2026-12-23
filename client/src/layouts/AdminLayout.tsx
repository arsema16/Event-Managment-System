import { useEffect, useState } from "react";
import API from "../lib/api";
import { BarChart3, Bell, CalendarCheck, LineChart, Banknote, ShieldCheck, Settings, Store, Users } from "lucide-react";
import DashboardLayout, { type NavItem } from "./DashboardLayout";

const items: NavItem[] = [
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
  return (
    <DashboardLayout theme="dark" suffix="Admin" items={items} footer={
      <div className="px-2 text-sm"><div className="font-medium text-white">Platform Operations</div><div className="text-gray-400">{status === "online" ? "API online" : status === "offline" ? "API unreachable" : "Checking API…"}</div></div>} />
  );
}
