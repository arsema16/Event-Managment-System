import { useState, useEffect, useCallback } from "react";
import API from "./services/api";
import { QRCodeSVG } from "qrcode.react";
import BarChart from "./components/BarChart";
import { exportToPDF, exportToExcel } from "./components/reportExport";

type Event = { id: string; title: string; description: string; date: string; location: string; price: number; };
type Stats = { totalEvents: number; totalRegistrations: number; totalUsers: number; totalRevenue: number; };
type RevenueRow = { id: string; title: string; date: string; location: string; price: number; revenue: number; tickets: number; registrations: number; byType: Record<string, number>; };
type Attendee = { id: string; ticketType: string; quantity: number; totalAmount: number; status: string; createdAt: string; user: { name: string; email: string }; ticketCode: string; };
type Tab = "overview" | "events" | "attendees" | "revenue" | "checkin" | "promotions";
type ScanResult = { success: boolean; message: string; attendee?: string; event?: string; ticketType?: string };

const FONT = "'Inter',system-ui,sans-serif";
const BG = "#07090f";
const CARD_BG = "rgba(255,255,255,0.04)";
const BORDER = "1px solid rgba(255,255,255,0.08)";
const PURPLE = "#a855f7";
const PINK = "#ec4899";
const GRAD = `linear-gradient(135deg, ${PURPLE}, ${PINK})`;

const pill = (color: string, bg: string, text: string) => (
  <span style={{ background: bg, color, borderRadius: 20, padding: "2px 10px", fontSize: 12, fontWeight: 600 }}>{text}</span>
);

const statusBadge = (status: string) => {
  if (status === "checked-in") return pill("#60a5fa", "rgba(96,165,250,0.15)", "Checked In");
  if (status === "confirmed") return pill("#4ade80", "rgba(74,222,128,0.15)", "Confirmed");
  return pill("#f59e0b", "rgba(245,158,11,0.15)", status);
};

export default function AdminDashboard({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>("overview");
  const [stats, setStats] = useState<Stats | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [revenueReport, setRevenueReport] = useState<RevenueRow[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [form, setForm] = useState({ title: "", description: "", date: "", location: "", price: "" });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const [scanInput, setScanInput] = useState("");
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [recentScans, setRecentScans] = useState<ScanResult[]>([]);
  const [showForm, setShowForm] = useState(false);

  // Revenue report filters
  const [revFilterEvent, setRevFilterEvent] = useState("");
  const [revFilterFrom,  setRevFilterFrom]  = useState("");
  const [revFilterTo,    setRevFilterTo]    = useState("");

  // Promotions state
  const [discountCodes, setDiscountCodes] = useState<any[]>([]);
  const [dcForm, setDcForm] = useState({ code: "", discount: "", maxUses: "100", expiresAt: "" });
  const [promoEventId, setPromoEventId] = useState("");
  const [promoDiscountCode, setPromoDiscountCode] = useState("");
  const [promoMsg, setPromoMsg] = useState("");
  const [broadcastTitle, setBroadcastTitle] = useState("");
  const [broadcastMessage, setBroadcastMessage] = useState("");

  const showToast = (msg: string, type: "success" | "error") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchStats = useCallback(async () => {
    try { const r = await API.get("/admin/stats"); setStats(r.data); } catch { /* ignore */ }
  }, []);

  const fetchEvents = useCallback(async () => {
    try { const r = await API.get("/events?_count=true"); setEvents(r.data); } catch { /* ignore */ }
  }, []);

  const fetchRevenue = useCallback(async () => {
    try { const r = await API.get("/admin/revenue"); setRevenueReport(r.data); } catch { /* ignore */ }
  }, []);

  const fetchAttendees = useCallback(async (eventId: string) => {
    try { const r = await API.get(`/admin/events/${eventId}/attendees`); setAttendees(r.data); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    fetchStats();
    fetchEvents();
    fetchRevenue();
  }, [fetchStats, fetchEvents, fetchRevenue]);

  // Fetch discount codes when promotions tab active
  const fetchDiscountCodes = useCallback(async () => {
    try { const r = await API.get("/promo/discounts"); setDiscountCodes(r.data); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (tab === "promotions") fetchDiscountCodes();
  }, [tab, fetchDiscountCodes]);

  useEffect(() => {
    if (selectedEventId) fetchAttendees(selectedEventId);
  }, [selectedEventId, fetchAttendees]);

  const resetForm = () => { setForm({ title: "", description: "", date: "", location: "", price: "" }); setEditingId(null); setShowForm(false); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...form, price: parseFloat(form.price) };
      if (editingId) { await API.put(`/events/${editingId}`, payload); showToast("Event updated", "success"); }
      else { await API.post("/events", payload); showToast("Event created", "success"); }
      resetForm();
      fetchEvents();
      fetchRevenue();
    } catch { showToast("Failed to save event", "error"); }
    finally { setLoading(false); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this event?")) return;
    try { await API.delete(`/events/${id}`); showToast("Event deleted", "success"); fetchEvents(); fetchRevenue(); }
    catch { showToast("Failed to delete event", "error"); }
  };

  const handleEdit = (ev: Event) => {
    setForm({ title: ev.title, description: ev.description, date: ev.date.slice(0, 16), location: ev.location, price: String(ev.price) });
    setEditingId(ev.id);
    setShowForm(true);
  };

  const handleCheckIn = async (code?: string) => {
    const ticketCode = code ?? scanInput;
    if (!ticketCode.trim()) return;
    try {
      const r = await API.post("/admin/checkin", { ticketCode });
      const reg = r.data.registration;
      const result: ScanResult = { success: true, message: "Check-in successful!", attendee: reg?.user?.name, event: reg?.event?.title, ticketType: reg?.ticketType };
      setScanResult(result);
      setRecentScans(prev => [result, ...prev].slice(0, 5));
      setScanInput("");
      if (selectedEventId) fetchAttendees(selectedEventId);
      showToast("Checked in successfully", "success");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? "Check-in failed";
      const result: ScanResult = { success: false, message: msg };
      setScanResult(result);
      setRecentScans(prev => [result, ...prev].slice(0, 5));
    }
  };

  // ── Styles ──────────────────────────────────────────────────────────────────
  const s = {
    root: { display: "flex", minHeight: "100vh", background: BG, fontFamily: FONT, color: "#e2e8f0" } as React.CSSProperties,
    sidebar: { width: 220, minHeight: "100vh", background: "rgba(255,255,255,0.03)", borderRight: "1px solid rgba(255,255,255,0.07)", display: "flex", flexDirection: "column" as const, padding: "24px 0", position: "sticky" as const, top: 0, height: "100vh" },
    logo: { padding: "0 20px 24px", fontSize: 20, fontWeight: 700, background: GRAD, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" },
    navBtn: (active: boolean): React.CSSProperties => ({ display: "block", width: "100%", textAlign: "left", padding: "10px 20px", background: active ? "rgba(168,85,247,0.15)" : "transparent", border: "none", borderLeft: active ? `3px solid ${PURPLE}` : "3px solid transparent", color: active ? "#c084fc" : "#94a3b8", cursor: "pointer", fontSize: 14, fontWeight: active ? 600 : 400, fontFamily: FONT, transition: "all .15s" }),
    logoutBtn: { marginTop: "auto", margin: "auto 20px 0", padding: "10px 16px", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: 8, color: "#f87171", cursor: "pointer", fontSize: 13, fontFamily: FONT },
    main: { flex: 1, padding: "32px 36px", overflowY: "auto" as const },
    pageTitle: { fontSize: 24, fontWeight: 700, marginBottom: 24, color: "#f1f5f9" },
    card: { background: CARD_BG, border: BORDER, borderRadius: 12, padding: 20 } as React.CSSProperties,
    grid4: { display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16, marginBottom: 28 } as React.CSSProperties,
    statCard: { background: CARD_BG, border: BORDER, borderRadius: 12, padding: "20px 24px" } as React.CSSProperties,
    statIcon: { width: 44, height: 44, borderRadius: 10, background: GRAD, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, marginBottom: 12 } as React.CSSProperties,
    statNum: { fontSize: 28, fontWeight: 700, color: "#f1f5f9", lineHeight: 1 },
    statLabel: { fontSize: 13, color: "#64748b", marginTop: 4 },
    table: { width: "100%", borderCollapse: "collapse" as const, fontSize: 14 },
    th: { textAlign: "left" as const, padding: "10px 14px", color: "#64748b", fontWeight: 600, fontSize: 12, textTransform: "uppercase" as const, borderBottom: BORDER },
    td: { padding: "12px 14px", borderBottom: "1px solid rgba(255,255,255,0.04)", color: "#cbd5e1" },
    btn: (variant: "primary" | "danger" | "ghost"): React.CSSProperties => ({
      padding: "8px 16px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: FONT,
      background: variant === "primary" ? GRAD : variant === "danger" ? "rgba(239,68,68,0.15)" : "rgba(255,255,255,0.06)",
      color: variant === "primary" ? "#fff" : variant === "danger" ? "#f87171" : "#94a3b8",
    }),
    input: { width: "100%", background: "rgba(255,255,255,0.05)", border: BORDER, borderRadius: 8, padding: "10px 14px", color: "#e2e8f0", fontSize: 14, fontFamily: FONT, outline: "none", boxSizing: "border-box" as const },
    label: { display: "block", fontSize: 12, color: "#64748b", marginBottom: 6, fontWeight: 600, textTransform: "uppercase" as const } as React.CSSProperties,
  };

  // ── Tabs ────────────────────────────────────────────────────────────────────
  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: "overview",    label: "Overview",    icon: "📊" },
    { id: "events",      label: "Events",      icon: "📅" },
    { id: "attendees",   label: "Attendees",   icon: "👥" },
    { id: "revenue",     label: "Revenue",     icon: "💰" },
    { id: "checkin",     label: "QR Check-in", icon: "📷" },
    { id: "promotions",  label: "Promotions",  icon: "📣" },
  ];

  const maxRevenue = Math.max(...revenueReport.map(r => r.revenue), 1);

  return (
    <div style={s.root}>
      {/* Toast */}
      {toast && (
        <div style={{ position: "fixed", top: 20, right: 20, zIndex: 9999, background: toast.type === "success" ? "rgba(74,222,128,0.15)" : "rgba(239,68,68,0.15)", border: `1px solid ${toast.type === "success" ? "rgba(74,222,128,0.3)" : "rgba(239,68,68,0.3)"}`, color: toast.type === "success" ? "#4ade80" : "#f87171", padding: "12px 20px", borderRadius: 10, fontSize: 14, fontWeight: 600 }}>
          {toast.msg}
        </div>
      )}

      {/* Sidebar */}
      <nav style={s.sidebar}>
        <div style={s.logo}>⚡ AdminPanel</div>
        {tabs.map(t => (
          <button key={t.id} style={s.navBtn(tab === t.id)} onClick={() => setTab(t.id)}>
            {t.icon} &nbsp;{t.label}
          </button>
        ))}
        <button style={s.logoutBtn} onClick={onLogout}>🚪 Logout</button>
      </nav>

      {/* Main */}
      <main style={s.main}>

        {/* ── OVERVIEW ── */}
        {tab === "overview" && (
          <div>
            <div style={s.pageTitle}>Dashboard Overview</div>
            <div style={s.grid4}>
              {[
                { icon: "📅", label: "Total Events", value: stats?.totalEvents ?? "—" },
                { icon: "🎟", label: "Tickets Sold", value: stats?.totalRegistrations ?? "—" },
                { icon: "👥", label: "Total Users", value: stats?.totalUsers ?? "—" },
                { icon: "💰", label: "Total Revenue", value: stats ? `${stats.totalRevenue.toLocaleString()} ETB` : "—" },
              ].map(c => (
                <div key={c.label} style={s.statCard}>
                  <div style={s.statIcon}>{c.icon}</div>
                  <div style={s.statNum}>{c.value}</div>
                  <div style={s.statLabel}>{c.label}</div>
                </div>
              ))}
            </div>
            {revenueReport.length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 24 }}>
                <div style={s.card}>
                  <BarChart
                    title="Ticket Sales by Event"
                    data={revenueReport.slice(0, 8).map(r => ({ label: r.title, value: r.tickets, color: "#a855f7" }))}
                    valueLabel="tickets"
                    height={200}
                  />
                </div>
                <div style={s.card}>
                  <BarChart
                    title="Revenue by Event (ETB)"
                    data={revenueReport.slice(0, 8).map(r => ({ label: r.title, value: r.revenue, color: "#ec4899" }))}
                    valueLabel="ETB"
                    height={200}
                  />
                </div>
              </div>
            )}

            <div style={s.card}>
              <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 16, color: "#f1f5f9" }}>Recent Events</div>
              <table style={s.table}>
                <thead>
                  <tr>
                    {["Title", "Date", "Tickets Sold", "Revenue", "Status"].map(h => <th key={h} style={s.th}>{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {revenueReport.slice(0, 8).map(ev => (
                    <tr key={ev.id}>
                      <td style={s.td}>{ev.title}</td>
                      <td style={s.td}>{new Date(ev.date).toLocaleDateString()}</td>
                      <td style={s.td}>{ev.tickets}</td>
                      <td style={s.td}>{ev.revenue.toLocaleString()} ETB</td>
                      <td style={s.td}>{new Date(ev.date) > new Date() ? pill("#4ade80", "rgba(74,222,128,0.15)", "Upcoming") : pill("#94a3b8", "rgba(148,163,184,0.15)", "Past")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── EVENTS ── */}
        {tab === "events" && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
              <div style={s.pageTitle}>Events</div>
              <button style={s.btn("primary")} onClick={() => { resetForm(); setShowForm(v => !v); }}>
                {showForm ? "✕ Cancel" : "+ Create Event"}
              </button>
            </div>

            {showForm && (
              <div style={{ ...s.card, marginBottom: 24 }}>
                <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 16, color: "#f1f5f9" }}>{editingId ? "Edit Event" : "New Event"}</div>
                <form onSubmit={handleSubmit}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
                    <div>
                      <label style={s.label}>Title</label>
                      <input style={s.input} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} required placeholder="Event title" />
                    </div>
                    <div>
                      <label style={s.label}>Location</label>
                      <input style={s.input} value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} required placeholder="Venue / City" />
                    </div>
                    <div style={{ gridColumn: "1/-1" }}>
                      <label style={s.label}>Description</label>
                      <textarea style={{ ...s.input, minHeight: 80, resize: "vertical" }} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Event description" />
                    </div>
                    <div>
                      <label style={s.label}>Date & Time</label>
                      <input type="datetime-local" style={s.input} value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} required />
                    </div>
                    <div>
                      <label style={s.label}>Price ($)</label>
                      <input type="number" min="0" step="0.01" style={s.input} value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} required placeholder="0.00" />
                    </div>
                  </div>
                  <button type="submit" style={s.btn("primary")} disabled={loading}>{loading ? "Saving…" : editingId ? "Update Event" : "Create Event"}</button>
                </form>
              </div>
            )}

            <div style={s.card}>
              <table style={s.table}>
                <thead>
                  <tr>{["Event", "Date", "Location", "Price", "Tickets Sold", "Actions"].map(h => <th key={h} style={s.th}>{h}</th>)}</tr>
                </thead>
                <tbody>
                  {events.map(ev => {
                    const rev = revenueReport.find(r => r.id === ev.id);
                    return (
                      <tr key={ev.id}>
                        <td style={{ ...s.td, fontWeight: 600, color: "#f1f5f9" }}>{ev.title}</td>
                        <td style={s.td}>{new Date(ev.date).toLocaleDateString()}</td>
                        <td style={s.td}>{ev.location}</td>
                        <td style={s.td}>{ev.price} ETB</td>
                        <td style={s.td}>{rev?.tickets ?? 0}</td>
                        <td style={{ ...s.td, display: "flex", gap: 8 }}>
                          <button style={s.btn("ghost")} onClick={() => handleEdit(ev)}>✏️ Edit</button>
                          <button style={s.btn("danger")} onClick={() => handleDelete(ev.id)}>🗑 Delete</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── ATTENDEES ── */}
        {tab === "attendees" && (
          <div>
            <div style={s.pageTitle}>Attendees</div>
            <div style={{ marginBottom: 20 }}>
              <label style={s.label}>Select Event</label>
              <select
                style={{ ...s.input, maxWidth: 360 }}
                value={selectedEventId ?? ""}
                onChange={e => { setSelectedEventId(e.target.value || null); setAttendees([]); }}
              >
                <option value="">— Choose an event —</option>
                {events.map(ev => <option key={ev.id} value={ev.id}>{ev.title} ({new Date(ev.date).toLocaleDateString()})</option>)}
              </select>
            </div>

            {selectedEventId && (
              <div style={s.card}>
                <table style={s.table}>
                  <thead>
                    <tr>{["Name", "Email", "Ticket Type", "Qty", "Amount", "Status", "Action"].map(h => <th key={h} style={s.th}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {attendees.length === 0 && (
                      <tr><td colSpan={7} style={{ ...s.td, textAlign: "center", color: "#475569" }}>No attendees found</td></tr>
                    )}
                    {attendees.map(a => (
                      <tr key={a.id}>
                        <td style={{ ...s.td, fontWeight: 600, color: "#f1f5f9" }}>{a.user.name}</td>
                        <td style={s.td}>{a.user.email}</td>
                        <td style={s.td}>{a.ticketType}</td>
                        <td style={s.td}>{a.quantity}</td>
                        <td style={s.td}>{a.totalAmount} ETB</td>
                        <td style={s.td}>{statusBadge(a.status)}</td>
                        <td style={s.td}>
                          {a.status !== "checked-in" && (
                            <button style={s.btn("primary")} onClick={() => handleCheckIn(a.ticketCode)}>Check In</button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── REVENUE ── */}
        {tab === "revenue" && (() => {
          // Apply filters
          const filtered = revenueReport.filter(r => {
            if (revFilterEvent && !r.title.toLowerCase().includes(revFilterEvent.toLowerCase())) return false;
            if (revFilterFrom && new Date(r.date) < new Date(revFilterFrom)) return false;
            if (revFilterTo   && new Date(r.date) > new Date(revFilterTo + "T23:59:59")) return false;
            return true;
          });
          const totalRev     = filtered.reduce((s, r) => s + r.revenue, 0);
          const totalTickets = filtered.reduce((s, r) => s + r.tickets, 0);

          return (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
              <div style={s.pageTitle}>Revenue Report</div>
              <div style={{ display: "flex", gap: 10 }}>
                <button style={{ ...s.btn("ghost"), display: "flex", alignItems: "center", gap: 6 }}
                  onClick={() => exportToPDF(filtered, { event: revFilterEvent, from: revFilterFrom, to: revFilterTo })}>
                  📄 Export PDF
                </button>
                <button style={{ ...s.btn("primary"), display: "flex", alignItems: "center", gap: 6 }}
                  onClick={() => exportToExcel(filtered, { event: revFilterEvent, from: revFilterFrom, to: revFilterTo })}>
                  📊 Export Excel
                </button>
              </div>
            </div>

            {/* Filters */}
            <div style={{ ...s.card, marginBottom: 20 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#64748b", marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.5px" }}>Filters</div>
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr auto", gap: 12, alignItems: "end" }}>
                <div>
                  <label style={s.label}>Event Name</label>
                  <input style={s.input} placeholder="Search by event name…" value={revFilterEvent} onChange={e => setRevFilterEvent(e.target.value)} />
                </div>
                <div>
                  <label style={s.label}>From Date</label>
                  <input type="date" style={{ ...s.input, colorScheme: "dark" }} value={revFilterFrom} onChange={e => setRevFilterFrom(e.target.value)} />
                </div>
                <div>
                  <label style={s.label}>To Date</label>
                  <input type="date" style={{ ...s.input, colorScheme: "dark" }} value={revFilterTo} onChange={e => setRevFilterTo(e.target.value)} />
                </div>
                <button style={s.btn("ghost")} onClick={() => { setRevFilterEvent(""); setRevFilterFrom(""); setRevFilterTo(""); }}>
                  Clear
                </button>
              </div>
            </div>

            {/* Summary cards */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 16, marginBottom: 28 }}>
              {[
                { label: "Total Revenue", value: `${totalRev.toLocaleString()} ETB` },
                { label: "Total Tickets", value: totalTickets },
                { label: "Avg per Event", value: filtered.length ? `${Math.round(totalRev / filtered.length).toLocaleString()} ETB` : "0 ETB" },
              ].map(c => (
                <div key={c.label} style={s.statCard}>
                  <div style={s.statNum}>{c.value}</div>
                  <div style={s.statLabel}>{c.label}</div>
                </div>
              ))}
            </div>

            {/* Bar charts */}
            {filtered.length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 24 }}>
                <div style={s.card}>
                  <BarChart
                    title="Revenue by Event (ETB)"
                    data={filtered.map(r => ({ label: r.title, value: r.revenue, color: "#a855f7" }))}
                    valueLabel="ETB"
                    height={200}
                  />
                </div>
                <div style={s.card}>
                  <BarChart
                    title="Tickets Sold by Event"
                    data={filtered.map(r => ({ label: r.title, value: r.tickets, color: "#ec4899" }))}
                    valueLabel="tickets"
                    height={200}
                  />
                </div>
              </div>
            )}

            {/* Table */}
            <div style={s.card}>
              <table style={s.table}>
                <thead>
                  <tr>{["Event", "Date", "Tickets", "Revenue", "General", "VIP", "Early Bird", "Bar"].map(h => <th key={h} style={s.th}>{h}</th>)}</tr>
                </thead>
                <tbody>
                  {filtered.length === 0 && (
                    <tr><td colSpan={8} style={{ ...s.td, textAlign: "center", color: "#475569" }}>No data matches the current filters</td></tr>
                  )}
                  {filtered.map(r => (
                    <tr key={r.id}>
                      <td style={{ ...s.td, fontWeight: 600, color: "#f1f5f9" }}>{r.title}</td>
                      <td style={s.td}>{new Date(r.date).toLocaleDateString()}</td>
                      <td style={s.td}>{r.tickets}</td>
                      <td style={s.td}>{r.revenue.toLocaleString()} ETB</td>
                      <td style={s.td}>{r.byType["General Admission"] ?? 0}</td>
                      <td style={s.td}>{r.byType["VIP"] ?? 0}</td>
                      <td style={s.td}>{r.byType["Early Bird"] ?? 0}</td>
                      <td style={{ ...s.td, minWidth: 120 }}>
                        <div style={{ background: "rgba(255,255,255,0.06)", borderRadius: 4, height: 8, overflow: "hidden" }}>
                          <div style={{ width: `${maxRevenue > 0 ? (r.revenue / maxRevenue) * 100 : 0}%`, height: "100%", background: GRAD, borderRadius: 4 }} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          );
        })()}

        {/* ── CHECK-IN ── */}
        {tab === "checkin" && (
          <div style={{ maxWidth: 560, margin: "0 auto" }}>
            <div style={s.pageTitle}>QR Check-in Scanner</div>
            <div style={{ ...s.card, marginBottom: 20 }}>
              <div style={{ fontSize: 16, fontWeight: 600, color: "#f1f5f9", marginBottom: 16 }}>Scan or Enter Ticket Code</div>
              <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
                <input
                  style={{ ...s.input, flex: 1 }}
                  value={scanInput}
                  onChange={e => setScanInput(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleCheckIn()}
                  placeholder="Paste ticket code or scan QR..."
                  autoFocus
                />
                <button style={{ ...s.btn("primary"), whiteSpace: "nowrap" }} onClick={() => handleCheckIn()}>Check In</button>
              </div>

              {scanResult && (
                <div style={{ background: scanResult.success ? "rgba(74,222,128,0.1)" : "rgba(239,68,68,0.1)", border: `1px solid ${scanResult.success ? "rgba(74,222,128,0.3)" : "rgba(239,68,68,0.3)"}`, borderRadius: 10, padding: 16 }}>
                  <div style={{ fontWeight: 700, color: scanResult.success ? "#4ade80" : "#f87171", marginBottom: 6 }}>
                    {scanResult.success ? "✅ " : "❌ "}{scanResult.message}
                  </div>
                  {scanResult.success && scanResult.attendee && (
                    <div style={{ fontSize: 13, color: "#94a3b8" }}>
                      <div>👤 {scanResult.attendee}</div>
                      {scanResult.event && <div>📅 {scanResult.event}</div>}
                      {scanResult.ticketType && <div>🎟 {scanResult.ticketType}</div>}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* QR preview for last scan input */}
            {scanInput.trim().length > 4 && (
              <div style={{ ...s.card, display: "flex", flexDirection: "column", alignItems: "center", gap: 12, marginBottom: 20 }}>
                <div style={{ fontSize: 13, color: "#64748b" }}>QR Preview</div>
                <QRCodeSVG value={scanInput} size={160} bgColor="transparent" fgColor="#e2e8f0" />
              </div>
            )}

            {recentScans.length > 0 && (
              <div style={s.card}>
                <div style={{ fontSize: 14, fontWeight: 600, color: "#94a3b8", marginBottom: 12 }}>Recent Scans</div>
                {recentScans.map((r, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: i < recentScans.length - 1 ? "1px solid rgba(255,255,255,0.05)" : "none" }}>
                    <span style={{ fontSize: 16 }}>{r.success ? "✅" : "❌"}</span>
                    <div>
                      <div style={{ fontSize: 13, color: r.success ? "#4ade80" : "#f87171", fontWeight: 600 }}>{r.message}</div>
                      {r.attendee && <div style={{ fontSize: 12, color: "#64748b" }}>{r.attendee}{r.event ? ` — ${r.event}` : ""}</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── PROMOTIONS ── */}
        {tab === "promotions" && (
          <div>
            <div style={s.pageTitle}>Promotions & Marketing</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>

              {/* Discount Codes */}
              <div style={s.card}>
                <div style={{ fontSize: 16, fontWeight: 700, color: "#f1f5f9", marginBottom: 16 }}>🏷️ Discount Codes</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                  <div><label style={s.label}>Code</label><input style={s.input} placeholder="SAVE20" value={dcForm.code} onChange={e => setDcForm(f => ({ ...f, code: e.target.value.toUpperCase() }))} /></div>
                  <div><label style={s.label}>Discount %</label><input type="number" min="1" max="100" style={s.input} placeholder="20" value={dcForm.discount} onChange={e => setDcForm(f => ({ ...f, discount: e.target.value }))} /></div>
                  <div><label style={s.label}>Max Uses</label><input type="number" style={s.input} value={dcForm.maxUses} onChange={e => setDcForm(f => ({ ...f, maxUses: e.target.value }))} /></div>
                  <div><label style={s.label}>Expires</label><input type="date" style={{ ...s.input, colorScheme: "dark" }} value={dcForm.expiresAt} onChange={e => setDcForm(f => ({ ...f, expiresAt: e.target.value }))} /></div>
                </div>
                <button style={{ ...s.btn("primary"), marginBottom: 16 }} onClick={async () => {
                  try {
                    await API.post("/promo/discounts", { code: dcForm.code, discount: Number(dcForm.discount), maxUses: Number(dcForm.maxUses), expiresAt: dcForm.expiresAt || null });
                    setDcForm({ code: "", discount: "", maxUses: "100", expiresAt: "" });
                    fetchDiscountCodes();
                    showToast("Discount code created", "success");
                  } catch { showToast("Failed to create code", "error"); }
                }}>+ Create Code</button>
                <div style={{ maxHeight: 200, overflowY: "auto" }}>
                  {discountCodes.map(dc => (
                    <div key={dc.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                      <div>
                        <span style={{ fontWeight: 700, color: "#a78bfa", fontSize: 14, letterSpacing: 1 }}>{dc.code}</span>
                        <span style={{ color: "#64748b", fontSize: 12, marginLeft: 10 }}>{dc.discount}% off · {dc.usedCount}/{dc.maxUses} used</span>
                      </div>
                      <button style={s.btn("danger")} onClick={async () => { await API.delete(`/promo/discounts/${dc.id}`); fetchDiscountCodes(); }}>✕</button>
                    </div>
                  ))}
                  {discountCodes.length === 0 && <p style={{ color: "#475569", fontSize: 13 }}>No codes yet</p>}
                </div>
              </div>

              {/* Email Blast */}
              <div style={s.card}>
                <div style={{ fontSize: 16, fontWeight: 700, color: "#f1f5f9", marginBottom: 16 }}>📧 Email Blast</div>
                <div style={{ marginBottom: 12 }}>
                  <label style={s.label}>Select Event</label>
                  <select style={s.input} value={promoEventId} onChange={e => setPromoEventId(e.target.value)}>
                    <option value="">— Choose event —</option>
                    {events.map(ev => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
                  </select>
                </div>
                <div style={{ marginBottom: 12 }}>
                  <label style={s.label}>Discount Code (optional)</label>
                  <input style={s.input} placeholder="e.g. SAVE20" value={promoDiscountCode} onChange={e => setPromoDiscountCode(e.target.value)} />
                </div>
                <button style={s.btn("primary")} onClick={async () => {
                  if (!promoEventId) return showToast("Select an event first", "error");
                  try {
                    const r = await API.post("/promo/email/promo", { eventId: promoEventId, discountCode: promoDiscountCode || undefined });
                    setPromoMsg(r.data.message);
                    showToast(r.data.message, "success");
                  } catch { showToast("Failed to send emails", "error"); }
                }}>📤 Send to All Users</button>
                {promoMsg && <p style={{ color: "#4ade80", fontSize: 13, marginTop: 10 }}>✓ {promoMsg}</p>}
              </div>

              {/* Push Notification Broadcast */}
              <div style={s.card}>
                <div style={{ fontSize: 16, fontWeight: 700, color: "#f1f5f9", marginBottom: 16 }}>🔔 Push Notification</div>
                <div style={{ marginBottom: 12 }}>
                  <label style={s.label}>Title</label>
                  <input style={s.input} placeholder="New event available!" value={broadcastTitle} onChange={e => setBroadcastTitle(e.target.value)} />
                </div>
                <div style={{ marginBottom: 12 }}>
                  <label style={s.label}>Message</label>
                  <textarea style={{ ...s.input, minHeight: 70, resize: "vertical" }} placeholder="Check out our latest events..." value={broadcastMessage} onChange={e => setBroadcastMessage(e.target.value)} />
                </div>
                <button style={s.btn("primary")} onClick={async () => {
                  if (!broadcastTitle || !broadcastMessage) return showToast("Fill in title and message", "error");
                  try {
                    const r = await API.post("/promo/notifications/broadcast", { title: broadcastTitle, message: broadcastMessage, type: "promo" });
                    setBroadcastTitle(""); setBroadcastMessage("");
                    showToast(r.data.message, "success");
                  } catch { showToast("Failed to broadcast", "error"); }
                }}>📣 Broadcast to All Users</button>
              </div>

              {/* Social Sharing */}
              <div style={s.card}>
                <div style={{ fontSize: 16, fontWeight: 700, color: "#f1f5f9", marginBottom: 16 }}>📱 Social Media Sharing</div>
                <div style={{ marginBottom: 12 }}>
                  <label style={s.label}>Select Event to Share</label>
                  <select style={s.input} value={promoEventId} onChange={e => setPromoEventId(e.target.value)}>
                    <option value="">— Choose event —</option>
                    {events.map(ev => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
                  </select>
                </div>
                {promoEventId && (() => {
                  const ev = events.find(e => e.id === promoEventId);
                  if (!ev) return null;
                  const text = encodeURIComponent(`🎉 Check out "${ev.title}" on EventFlow! 📅 ${new Date(ev.date).toLocaleDateString()}`);
                  const url  = encodeURIComponent("http://localhost:5173");
                  return (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      {[
                        { label: "Share on Twitter / X", icon: "🐦", color: "#1d9bf0", href: `https://twitter.com/intent/tweet?text=${text}&url=${url}` },
                        { label: "Share on Facebook",    icon: "📘", color: "#1877f2", href: `https://www.facebook.com/sharer/sharer.php?u=${url}&quote=${text}` },
                        { label: "Share on Telegram",    icon: "✈️", color: "#0088cc", href: `https://t.me/share/url?url=${url}&text=${text}` },
                        { label: "Share on WhatsApp",    icon: "💬", color: "#25d366", href: `https://wa.me/?text=${text}%20${url}` },
                      ].map(s => (
                        <a key={s.label} href={s.href} target="_blank" rel="noreferrer"
                          style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 10, background: `${s.color}18`, border: `1px solid ${s.color}40`, color: "#fff", textDecoration: "none", fontSize: 14, fontWeight: 600, transition: "opacity 0.2s" }}>
                          <span style={{ fontSize: 18 }}>{s.icon}</span> {s.label}
                        </a>
                      ))}
                    </div>
                  );
                })()}
                {!promoEventId && <p style={{ color: "#475569", fontSize: 13 }}>Select an event to generate share links</p>}
              </div>

            </div>
          </div>
        )}

      </main>
    </div>
  );
}
