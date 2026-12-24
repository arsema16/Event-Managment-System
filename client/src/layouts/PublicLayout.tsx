import { useState } from "react";
import { Bell } from "lucide-react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { WishlistProvider, type PublicEvent } from "../components/public";
import { useApi } from "../lib/useApi";
import ErrorBoundary from "../components/public/ErrorBoundary";
import { Logo, Button } from "../components/ui";
import { useAuth, homeFor } from "../lib/authContext";

type NavItem = { to: string; label: string; end?: boolean };
const HOME = { to: "/", label: "Home", end: true };
const EXPLORE = { to: "/events", label: "Explore Events", end: true };
const CATS = { to: "/categories", label: "Categories" };
const HOW = { to: "/how-it-works", label: "How It Works" };
const CREATE = { to: "/organizer/events/new", label: "Create Event" };

/** Organizers has no directory page: it opens the profile of the first featured organizer. */
function useOrganizersLink(enabled: boolean) {
  const { data } = useApi<PublicEvent[]>(enabled ? "/public/featured" : null);
  const id = data?.find((e) => e.organizer)?.organizer?.id;
  return id ? `/organizers/${id}` : "/organizers";
}

export function Navbar() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const orgPage = pathname === "/categories" || pathname.startsWith("/organizers/");
  const orgLink = useOrganizersLink(orgPage);
  const ORGS: NavItem = { to: orgLink, label: "Organizers" };
  let links: NavItem[] = [HOME, EXPLORE, CATS, HOW, CREATE];
  if (orgPage) links = [HOME, EXPLORE, CATS, ORGS, CREATE];
  else if (pathname === "/about") links = [HOME, EXPLORE, CATS, { to: "/about", label: "About" }, { to: "/contact", label: "Contact" }, CREATE];
  else if (pathname === "/contact") links = [HOME, EXPLORE, CATS, { to: "/about", label: "About" }, { to: "/contact", label: "Contact" }];
  const active = (l: NavItem) => (l.label === "Organizers" ? pathname.startsWith("/organizers/") : l.label === "Explore Events" ? pathname === "/events" : pathname === l.to);
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-8">
        <Logo />
        {/* Desktop nav */}
        <nav className="hidden items-center gap-8 md:flex">
          {links.map((l) => (
            <Link key={l.label} to={l.to} className={`text-[14px] font-medium transition ${active(l) ? "text-brand" : "text-ink-soft hover:text-ink"}`}>{l.label}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          {user ? (
            <Link to={homeFor(user.role)}><Button size="sm">My Dashboard</Button></Link>
          ) : (
            <>
              {pathname === "/categories" && (
                <Link to="/notifications" aria-label="Notifications" className="relative mr-2 text-ink-soft"><Bell size={16} /><i className="absolute -right-0.5 -top-1 h-1.5 w-1.5 rounded-full bg-brand" /></Link>
              )}
              <Link to="/login" className="px-3 text-[14px] font-medium text-ink-soft hover:text-ink">Login</Link>
              <Link to="/register"><Button size="sm" className="!px-3 sm:!px-5 !py-2.5 !rounded-lg text-[14px]">Get Started</Button></Link>
            </>
          )}
          {/* Hamburger — mobile only */}
          <button
            aria-label="Open menu"
            className="ml-2 text-2xl leading-none text-ink md:hidden"
            onClick={() => setMobileMenuOpen((v) => !v)}
          >
            {mobileMenuOpen ? "✕" : "☰"}
          </button>
        </div>
      </div>

      {/* Mobile dropdown menu */}
      {mobileMenuOpen && (
        <nav className="border-t border-line bg-white px-4 py-3 md:hidden">
          {links.map((l) => (
            <Link
              key={l.label}
              to={l.to}
              onClick={() => setMobileMenuOpen(false)}
              className={`block py-2.5 text-[15px] font-medium transition ${active(l) ? "text-brand" : "text-ink-soft hover:text-ink"}`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}

const TAG = "© 2026 MELA Technologies. Discover. Connect. Experience.";
const footers: Record<string, { text: string; links: [string, string][] }> = {
  "/categories": { text: TAG, links: [["Explore", "/events"], ["For Organizers", "/register"], ["System Status", "/contact"]] },
  "/how-it-works": { text: TAG, links: [["Explore", "/events"], ["Categories", "/categories"], ["Get Started", "/register"]] },
  "/about": { text: TAG, links: [["Explore", "/events"], ["How It Works", "/how-it-works"], ["Contact", "/contact"]] },
};

export function Footer() {
  const { pathname } = useLocation();
  const cfg = footers[pathname] ?? {
    text: "© 2026 MELA. All rights reserved.",
    links: [["About", "/about"], ["Help Center", "/help"], ["Terms", "/terms"], ["Privacy", "/privacy"]] as [string, string][],
  };
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 sm:px-8 py-8 text-sm text-ink-soft">
        <span>{cfg.text}</span>
        <nav className="flex gap-7">
          {cfg.links.map(([l, to]) => <Link key={l} to={to} className="hover:text-ink">{l}</Link>)}
        </nav>
      </div>
    </footer>
  );
}

export default function PublicLayout() {
  const { pathname } = useLocation();
  return (
    <WishlistProvider>
      <div className="flex min-h-screen flex-col">
        <Navbar />
        <main className="flex-1"><ErrorBoundary><Outlet /></ErrorBoundary></main>
        {pathname !== "/" && <Footer />}{/* the landing page renders its own larger footer */}
      </div>
    </WishlistProvider>
  );
}
