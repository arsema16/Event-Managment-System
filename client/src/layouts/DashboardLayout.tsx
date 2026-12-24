import { useState } from "react";
import type { ComponentType, ReactNode } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Logo } from "../components/ui";

export interface NavItem { to: string; label: string; icon: ComponentType<{ size?: number; className?: string }>; end?: boolean }

/** Sidebar shell shared by the attendee, organizer and admin areas (dark theme is admin). */
export default function DashboardLayout({ suffix, subtitle, items, theme, footer }: {
  suffix?: string; subtitle?: string; items: NavItem[]; theme: "light" | "dark"; footer?: ReactNode;
}) {
  const dark = theme === "dark";
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const sidebarContent = (
    <>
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
          <NavLink key={to} to={to} end={end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-4 py-3 text-[15px] font-semibold transition ${
                isActive
                  ? dark ? "bg-white/10 text-white" : "bg-brand-soft text-brand-dark"
                  : dark ? "text-gray-400 hover:bg-white/5 hover:text-white" : "text-ink-soft hover:bg-surface-alt hover:text-ink"}`}>
            {({ isActive }) => (<><Icon size={20} className={isActive ? (dark ? "text-brand-ring" : "text-brand") : ""} />{label}</>)}
          </NavLink>
        ))}
      </nav>
      {footer && <div className={`border-t p-4 ${dark ? "border-navy-line" : "border-line"}`}>{footer}</div>}
    </>
  );

  return (
    <div className="flex min-h-screen">
      {/* Mobile top bar — visible only below md */}
      <div className={`fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b px-4 md:hidden ${dark ? "border-navy-line bg-navy" : "border-line bg-white"}`}>
        <Logo light={dark} size={32} suffix={suffix} />
        <button
          aria-label="Open menu"
          onClick={() => setSidebarOpen(true)}
          className={`text-2xl leading-none ${dark ? "text-white" : "text-ink"}`}
        >
          ☰
        </button>
      </div>

      {/* Mobile drawer backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Mobile drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col transition-transform duration-200 md:hidden
          ${dark ? "w-[288px] border-r border-navy-line bg-navy" : "w-[256px] border-r border-line bg-white"}
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex items-center justify-between px-4 pt-4">
          <span />
          <button
            aria-label="Close menu"
            onClick={() => setSidebarOpen(false)}
            className={`text-xl leading-none ${dark ? "text-white" : "text-ink"}`}
          >
            ✕
          </button>
        </div>
        {sidebarContent}
      </aside>

      {/* Desktop sidebar — hidden below md */}
      <aside className={`sticky top-0 hidden h-screen ${dark ? "w-[288px]" : "w-[256px]"} shrink-0 flex-col border-r md:flex ${dark ? "border-navy-line bg-navy" : "border-line bg-white"}`}>
        {sidebarContent}
      </aside>

      {/* Main content — full width on mobile, flex-1 on desktop */}
      <main className="min-w-0 flex-1 bg-surface-alt pt-14 md:pt-0">
        <div className="mx-auto max-w-[1440px] p-4 sm:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
