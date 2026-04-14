import { useEffect, useState, useCallback } from "react";
import API from "./services/api";
import EventListings from "./EventListings";
import EventDetails from "./EventDetails";
import AccountPage from "./AccountPage";
import NotificationBell from "./NotificationBell";

type Event = {
  id: string;
  title: string;
  description: string;
  date: string;
  location: string;
  price: number;
};

type Page = "discover" | "my-events" | "about" | "account";

const CATEGORIES = [
  { label: "All",         icon: "✨", key: "all" },
  { label: "Music",       icon: "🎵", key: "music" },
  { label: "Business",    icon: "💼", key: "business" },
  { label: "Sports",      icon: "🏃", key: "sports" },
  { label: "Weddings",    icon: "💍", key: "wedding" },
  { label: "Conferences", icon: "🎤", key: "conference" },
  { label: "Art",         icon: "🎨", key: "art" },
];

function getCategoryKey(event: Event) {
  const t = (event.title + " " + event.description).toLowerCase();
  if (t.includes("music") || t.includes("concert") || t.includes("festival")) return "music";
  if (t.includes("business") || t.includes("startup") || t.includes("finance")) return "business";
  if (t.includes("sport") || t.includes("run") || t.includes("marathon"))       return "sports";
  if (t.includes("wedding") || t.includes("bride"))                              return "wedding";
  if (t.includes("conference") || t.includes("summit") || t.includes("seminar"))return "conference";
  if (t.includes("art") || t.includes("exhibit") || t.includes("gallery"))      return "art";
  return "all";
}

export default function UserDashboard({ onLogout }: { onLogout: () => void }) {
  const [page, setPage]                       = useState<Page>("discover");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [myEvents, setMyEvents]               = useState<Event[]>([]);
  const [registered, setRegistered]           = useState<Set<string>>(new Set());
  const [loadingId, setLoadingId]             = useState<string | null>(null);
  const [toast, setToast]                     = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const fetchMyEvents = useCallback(() => {
    API.get("/events/my-registrations").then((r) => {
      // r.data is now full registration objects with .event nested
      const regs = r.data;
      setMyEvents(regs.map((reg: any) => reg.event));
      setRegistered(new Set(regs.map((reg: any) => reg.eventId)));
    });
  }, []);

  useEffect(() => { fetchMyEvents(); }, []);

  const showToast = (msg: string, type: "success" | "error") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleRegister = async (id: string) => {
    try {
      await API.post(`/events/${id}/register`, {});
      setRegistered((p) => new Set([...p, id]));
      fetchMyEvents();
      showToast("Successfully registered!", "success");
    } catch (e: any) {
      showToast(e.response?.data?.error || "Registration failed", "error");
    }
  };

  const navTo = (p: Page) => { setPage(p); setSelectedEventId(null); };

  return (
    <div style={{ minHeight: "100vh", background: "#07090f", color: "#fff", fontFamily: "'Inter',system-ui,sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
        @keyframes fadeUp{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:translateY(0)}}
        @keyframes spin{to{transform:rotate(360deg)}}
      `}</style>

      {/* Toast */}
      {toast && (
        <div style={{ position: "fixed", top: 24, right: 24, zIndex: 9999, padding: "12px 20px", borderRadius: 12, fontSize: 14, fontWeight: 500, animation: "fadeUp 0.2s ease",
          background: toast.type === "success" ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)",
          border: `1px solid ${toast.type === "success" ? "rgba(34,197,94,0.4)" : "rgba(239,68,68,0.4)"}`,
          color: toast.type === "success" ? "#4ade80" : "#f87171", boxShadow: "0 8px 32px rgba(0,0,0,0.5)" }}>
          {toast.type === "success" ? "✓ " : "✕ "}{toast.msg}
        </div>
      )}

      {/* ── NAVBAR ── */}
      <nav style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 48px", height: 64, borderBottom: "1px solid rgba(255,255,255,0.06)", background: "rgba(7,9,15,0.92)", backdropFilter: "blur(12px)", position: "sticky", top: 0, zIndex: 100 }}>
        <button onClick={() => navTo("discover")} style={{ display: "flex", alignItems: "center", gap: 10, background: "none", border: "none", cursor: "pointer", padding: 0 }}>
          <div style={{ width: 34, height: 34, borderRadius: 10, background: "linear-gradient(135deg,#7c3aed,#db2777)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17 }}>📅</div>
          <span style={{ fontWeight: 800, fontSize: 18, letterSpacing: "-0.4px", color: "#fff" }}>EventFlow</span>
        </button>

        <div style={{ display: "flex", gap: 4 }}>
          {([["discover", "Discover"], ["my-events", "My Events"], ["account", "Account"], ["about", "About"]] as [Page, string][]).map(([p, label]) => (
            <button key={p} onClick={() => navTo(p)}
              style={{ padding: "8px 16px", borderRadius: 8, border: "none", background: page === p && !selectedEventId ? "rgba(124,58,237,0.2)" : "transparent", color: page === p && !selectedEventId ? "#a78bfa" : "rgba(255,255,255,0.5)", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", transition: "all 0.2s" }}>
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <NotificationBell />
          <span style={{ color: "rgba(255,255,255,0.35)", fontSize: 13 }}>{registered.size} registered</span>
          <button onClick={onLogout} style={{ padding: "8px 18px", borderRadius: 9, border: "1px solid rgba(255,255,255,0.1)", background: "transparent", color: "rgba(255,255,255,0.55)", fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>
            Logout
          </button>
        </div>
      </nav>

      {/* ── EVENT DETAILS ── */}
      {selectedEventId && (
        <EventDetails
          eventId={selectedEventId}
          registered={registered}
          onRegister={handleRegister}
          onBack={() => setSelectedEventId(null)}
        />
      )}

      {/* ── DISCOVER ── */}
      {!selectedEventId && page === "discover" && (
        <EventListings
          registered={registered}
          onRegister={handleRegister}
          onViewDetails={(id) => setSelectedEventId(id)}
        />
      )}

      {/* ── MY EVENTS ── */}
      {!selectedEventId && page === "my-events" && (
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "48px" }}>
          <div style={{ marginBottom: 32 }}>
            <h1 style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.5px", marginBottom: 4 }}>My Registered Events</h1>
            <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 14 }}>You've registered for {myEvents.length} event{myEvents.length !== 1 ? "s" : ""}</p>
          </div>
          {myEvents.length === 0 ? (
            <div style={{ textAlign: "center", padding: "80px 0", color: "rgba(255,255,255,0.25)" }}>
              <div style={{ fontSize: 48, marginBottom: 16 }}>📭</div>
              <p style={{ fontSize: 16, marginBottom: 20 }}>You haven't registered for any events yet.</p>
              <button onClick={() => navTo("discover")} style={{ padding: "10px 24px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#7c3aed,#db2777)", color: "#fff", fontWeight: 600, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>
                Browse Events
              </button>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(300px,1fr))", gap: 20 }}>
              {myEvents.map((e) => {
                const catInfo = CATEGORIES.find(c => c.key === getCategoryKey(e)) || CATEGORIES[0];
                return (
                  <div key={e.id} style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(124,58,237,0.3)", borderRadius: 20, overflow: "hidden" }}>
                    <div style={{ height: 3, background: "linear-gradient(90deg,#4ade80,#22c55e)" }} />
                    <div style={{ padding: "20px 22px 22px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                        <span style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.4)", borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 600 }}>{catInfo.icon} {catInfo.label}</span>
                        <span style={{ background: "rgba(34,197,94,0.15)", color: "#4ade80", borderRadius: 8, padding: "3px 10px", fontSize: 12, fontWeight: 700 }}>✓ Registered</span>
                      </div>
                      <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 8 }}>{e.title}</h3>
                      <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 13, marginBottom: 12, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" } as React.CSSProperties}>{e.description}</p>
                      <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 16 }}>
                        <span style={{ color: "rgba(255,255,255,0.45)", fontSize: 13 }}>📍 {e.location}</span>
                        <span style={{ color: "rgba(255,255,255,0.45)", fontSize: 13 }}>🗓 {new Date(e.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</span>
                      </div>
                      <button onClick={() => setSelectedEventId(e.id)}
                        style={{ width: "100%", padding: "10px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.7)", fontWeight: 600, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>
                        View Details
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── ACCOUNT ── */}
      {!selectedEventId && page === "account" && (
        <AccountPage
          onViewDetails={(id) => setSelectedEventId(id)}
          onLogout={onLogout}
        />
      )}

      {/* ── ABOUT ── */}
      {!selectedEventId && page === "about" && (
        <div style={{ maxWidth: 700, margin: "0 auto", padding: "72px 48px", textAlign: "center" }}>
          <div style={{ fontSize: 56, marginBottom: 24 }}>📅</div>
          <h1 style={{ fontSize: 40, fontWeight: 800, letterSpacing: "-1px", marginBottom: 16 }}>About EventFlow</h1>
          <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 16, lineHeight: 1.8, marginBottom: 32 }}>
            EventFlow is your all-in-one platform for discovering, creating, and managing events. From intimate gatherings to large-scale conferences, we make it easy to connect people with experiences they'll never forget.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 20, marginTop: 40 }}>
            {[["12K+", "Events Created"], ["50K+", "Happy Attendees"], ["98%", "Satisfaction Rate"]].map(([num, label]) => (
              <div key={label} style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 16, padding: "28px 20px" }}>
                <div style={{ fontSize: 32, fontWeight: 800, background: "linear-gradient(90deg,#a78bfa,#f472b6)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", marginBottom: 6 }}>{num}</div>
                <div style={{ color: "rgba(255,255,255,0.4)", fontSize: 14 }}>{label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer */}
      {!selectedEventId && (
        <footer style={{ borderTop: "1px solid rgba(255,255,255,0.06)", padding: "28px 48px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 28, height: 28, borderRadius: 8, background: "linear-gradient(135deg,#7c3aed,#db2777)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>📅</div>
            <span style={{ fontWeight: 700, fontSize: 15 }}>EventFlow</span>
          </div>
          <span style={{ color: "rgba(255,255,255,0.25)", fontSize: 13 }}>© 2026 EventFlow. All rights reserved.</span>
        </footer>
      )}
    </div>
  );
}
