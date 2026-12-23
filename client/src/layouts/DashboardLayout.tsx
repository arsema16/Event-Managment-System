import type { ComponentType, ReactNode } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Logo } from "../components/ui";

export interface NavItem { to: string; label: string; icon: ComponentType<{ size?: number; className?: string }>; end?: boolean }

/** Sidebar shell shared by the attendee, organizer and admin areas (dark theme is admin). */
export default function DashboardLayout({ suffix, subtitle, items, theme, footer }: {
  suffix?: string; subtitle?: string; items: NavItem[]; theme: "light" | "dark"; footer?: ReactNode;
}) {
  const dark = theme === "dark";
  return (
    <div className="flex min-h-screen">
      <aside className={`sticky top-0 flex h-screen ${dark ? "w-[288px]" : "w-[256px]"} shrink-0 flex-col border-r ${dark ? "border-navy-line bg-navy" : "border-line bg-white"}`}>
        <div className="px-6 pb-4 pt-6">
          {subtitle ? (
            <div className="flex items-center gap-3">
              <Logo light={dark} size={40} suffix={undefined} />
            </div>
          ) : <Logo light={dark} suffix={suffix} size={40} />}
          {subtitle && <div className={`-mt-1 ml-[52px] text-sm ${dark ? "text-gray-400" : "text-ink-soft"}`}>{subtitle}</div>}
        </div>
        <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-4">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-4 py-3 text-[15px] font-semibold transition ${
                isActive
                  ? dark ? "bg-white/10 text-white" : "bg-brand-soft text-brand-dark"
                  : dark ? "text-gray-400 hover:bg-white/5 hover:text-white" : "text-ink-soft hover:bg-surface-alt hover:text-ink"}`}>
              {({ isActive }) => (<><Icon size={20} className={isActive ? (dark ? "text-brand-ring" : "text-brand") : ""} />{label}</>)}
            </NavLink>
          ))}
        </nav>
        {footer && <div className={`border-t p-4 ${dark ? "border-navy-line" : "border-line"}`}>{footer}</div>}
      </aside>
      <main className="min-w-0 flex-1 bg-surface-alt"><div className="mx-auto max-w-[1440px] p-8"><Outlet /></div></main>
    </div>
  );
}
