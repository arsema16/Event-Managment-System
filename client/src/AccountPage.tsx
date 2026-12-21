import { useEffect, useState, useCallback } from "react";
import { QRCodeSVG } from "qrcode.react";
import API from "./services/api";

type Event = {
  id: string; title: string; description: string;
  date: string; location: string; price: number;
};

type Registration = {
  id: string; ticketCode: string; ticketType: string;
  quantity: number; totalAmount: number; paymentMethod: string;
  status: string; createdAt: string; event: Event;
};

type Tab = "tickets" | "wishlist" | "reminders" | "profile";

function parseToken() {
  try {
    const t = localStorage.getItem("token") || "";
    return JSON.parse(atob(t.split(".")[1]));
  } catch { return {}; }
}

export default function AccountPage({
  onViewDetails,
  onLogout,
}: {
  onViewDetails: (id: string) => void;
  onLogout: () => void;
}) {
  const [tab, setTab]                   = useState<Tab>("tickets");
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [wishlist, setWishlist]         = useState<Event[]>([]);
  const [reminders, setReminders]       = useState<Set<string>>(new Set());
  const [ticketModal, setTicketModal]   = useState<Registration | null>(null);
  const [loading, setLoading]           = useState(true);
  const [toast, setToast]               = useState<{ msg: string; type: "success"|"error" } | null>(null);

  const user = parseToken();

  const showToast = (msg: string, type: "success"|"error") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [regsRes, wishRes] = await Promise.all([
        API.get("/events/my-registrations"),
        API.get("/wishlist"),
      ]);
      setRegistrations(regsRes.data);
      setWishlist(wishRes.data);
      // Load reminders from localStorage
      const saved = JSON.parse(localStorage.getItem("reminders") || "[]");
      setReminders(new Set(saved));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, []);

  const toggleReminder = (eventId: string) => {
    setReminders((prev) => {
      const next = new Set(prev);
      if (next.has(eventId)) { next.delete(eventId); showToast("Reminder removed", "error"); }
      else { next.add(eventId); showToast("Reminder set! We'll notify you before the event.", "success"); }
      localStorage.setItem("reminders", JSON.stringify([...next]));
      return next;
    });
  };

  const removeWishlist = async (eventId: string) => {
    await API.delete(`/wishlist/${eventId}`);
    setWishlist((p) => p.filter((e) => e.id !== eventId));
    showToast("Removed from wishlist", "error");
  };

  const tabs: { id: Tab; label: string; icon: string; count?: number }[] = [
    { id: "tickets",   label: "My Tickets",  icon: "🎟️", count: registrations.length },
    { id: "wishlist",  label: "Wishlist",     icon: "❤️",  count: wishlist.length },
    { id: "reminders", label: "Reminders",    icon: "🔔",  count: reminders.size },
    { id: "profile",   label: "Profile",      icon: "👤" },
  ];

  return (
    <div style={{ maxWidth: 1000, margin: "0 auto", padding: "48px 32px 80px", fontFamily: "'Inter',system-ui,sans-serif", color: "#fff" }}>
      <style>{`
        @keyframes fadeIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        @keyframes spin{to{transform:rotate(360deg)}}
      `}</style>

      {/* Toast */}
      {toast && (
        <div style={{ position:"fixed", top:24, right:24, zIndex:9999, padding:"12px 20px", borderRadius:12, fontSize:14, fontWeight:500,
          background: toast.type==="success" ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)",
          border: `1px solid ${toast.type==="success" ? "rgba(34,197,94,0.4)" : "rgba(239,68,68,0.4)"}`,
          color: toast.type==="success" ? "#4ade80" : "#f87171", boxShadow:"0 8px 32px rgba(0,0,0,0.5)" }}>
          {toast.type==="success" ? "✓ " : "✕ "}{toast.msg}
        </div>
      )}

      {/* Ticket Modal */}
      {ticketModal && (
        <div style={{ position:"fixed", inset:0, zIndex:1000, display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}
          onClick={(e) => { if (e.target === e.currentTarget) setTicketModal(null); }}>
          <div style={{ position:"absolute", inset:0, background:"rgba(0,0,0,0.85)", backdropFilter:"blur(8px)" }} />
          <div style={{ position:"relative", width:"100%", maxWidth:420, background:"#0f0f18", border:"1px solid rgba(255,255,255,0.1)", borderRadius:24, overflow:"hidden", boxShadow:"0 32px 80px rgba(0,0,0,0.8)" }}>
            <div style={{ height:4, background:"linear-gradient(90deg,#7c3aed,#db2777)" }} />
            <div style={{ padding:"28px 28px 24px" }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:24 }}>
                <h3 style={{ fontSize:18, fontWeight:800 }}>E-Ticket</h3>
                <button onClick={() => setTicketModal(null)} style={{ background:"rgba(255,255,255,0.08)", border:"none", color:"#fff", width:32, height:32, borderRadius:"50%", cursor:"pointer", fontSize:16 }}>✕</button>
              </div>

              {/* QR */}
              <div style={{ display:"flex", justifyContent:"center", marginBottom:20 }}>
                <div style={{ background:"#fff", padding:12, borderRadius:16 }}>
                  <QRCodeSVG value={`EVENTFLOW:${ticketModal.ticketCode}`} size={140} level="H" />
                </div>
              </div>

              <div style={{ background:"rgba(255,255,255,0.04)", borderRadius:14, padding:"16px", marginBottom:16 }}>
                <p style={{ fontWeight:800, fontSize:16, marginBottom:12 }}>{ticketModal.event.title}</p>
                {[
                  ["Ticket Type", ticketModal.ticketType],
                  ["Quantity",    `${ticketModal.quantity} ticket${ticketModal.quantity>1?"s":""}`],
                  ["Total Paid",  ticketModal.totalAmount===0 ? "Free" : `${ticketModal.totalAmount} ETB`],
                  ["Date",        new Date(ticketModal.event.date).toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric"})],
                  ["Venue",       ticketModal.event.location],
                  ["Ticket ID",   ticketModal.ticketCode.slice(0,12).toUpperCase()],
                ].map(([label, value]) => (
                  <div key={label} style={{ display:"flex", justifyContent:"space-between", marginBottom:8 }}>
                    <span style={{ color:"rgba(255,255,255,0.4)", fontSize:13 }}>{label}</span>
                    <span style={{ fontSize:13, fontWeight:600, textAlign:"right", maxWidth:"60%" }}>{value}</span>
                  </div>
                ))}
              </div>

              <div style={{ display:"flex", justifyContent:"center", marginBottom:16 }}>
                <span style={{ background:"rgba(34,197,94,0.15)", color:"#4ade80", borderRadius:8, padding:"5px 16px", fontSize:13, fontWeight:700, border:"1px solid rgba(34,197,94,0.3)" }}>
                  ✓ CONFIRMED
                </span>
              </div>

              <button
                onClick={() => {
                  const el = document.createElement("a");
                  el.href = `data:text/plain;charset=utf-8,EventFlow Ticket%0AEvent: ${ticketModal.event.title}%0AType: ${ticketModal.ticketType}%0AQty: ${ticketModal.quantity}%0ACode: ${ticketModal.ticketCode}%0ADate: ${new Date(ticketModal.event.date).toLocaleString()}%0AVenue: ${ticketModal.event.location}`;
                  el.download = `ticket-${ticketModal.ticketCode.slice(0,8)}.txt`;
                  el.click();
                  showToast("Ticket downloaded!", "success");
                }}
                style={{ width:"100%", padding:"12px", borderRadius:11, border:"none", background:"linear-gradient(135deg,#7c3aed,#db2777)", color:"#fff", fontWeight:700, fontSize:14, cursor:"pointer", fontFamily:"inherit" }}>
                ⬇ Download Ticket
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:36 }}>
        <div>
          <h1 style={{ fontSize:28, fontWeight:800, letterSpacing:"-0.5px", marginBottom:4 }}>My Account</h1>
          <p style={{ color:"rgba(255,255,255,0.4)", fontSize:14 }}>Manage your tickets, wishlist and preferences</p>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:12 }}>
          <div style={{ width:44, height:44, borderRadius:12, background:"linear-gradient(135deg,#7c3aed,#db2777)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:20 }}>
            {user.name?.[0]?.toUpperCase() || "U"}
          </div>
          <div>
            <p style={{ fontWeight:700, fontSize:15 }}>{user.name || "User"}</p>
            <p style={{ color:"rgba(255,255,255,0.4)", fontSize:12 }}>{user.email || ""}</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display:"flex", gap:4, borderBottom:"1px solid rgba(255,255,255,0.07)", marginBottom:32 }}>
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ display:"flex", alignItems:"center", gap:8, padding:"10px 18px", background:"none", border:"none", borderBottom:`2px solid ${tab===t.id?"#a78bfa":"transparent"}`, color: tab===t.id ? "#a78bfa" : "rgba(255,255,255,0.45)", fontSize:14, fontWeight:600, cursor:"pointer", fontFamily:"inherit", transition:"all 0.2s", marginBottom:-1 }}>
            {t.icon} {t.label}
            {t.count !== undefined && t.count > 0 && (
              <span style={{ background: tab===t.id ? "rgba(124,58,237,0.3)" : "rgba(255,255,255,0.08)", color: tab===t.id ? "#a78bfa" : "rgba(255,255,255,0.4)", borderRadius:100, padding:"1px 8px", fontSize:11, fontWeight:700 }}>{t.count}</span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ display:"flex", justifyContent:"center", padding:"60px 0" }}>
          <div style={{ width:36, height:36, border:"3px solid rgba(124,58,237,0.3)", borderTopColor:"#7c3aed", borderRadius:"50%", animation:"spin 0.8s linear infinite" }} />
        </div>
      ) : (
        <div style={{ animation:"fadeIn 0.3s ease" }}>

          {/* ── MY TICKETS ── */}
          {tab === "tickets" && (
            <div>
              {registrations.length === 0 ? (
                <Empty icon="🎟️" text="No tickets yet" sub="Book an event to see your tickets here" />
              ) : (
                <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
                  {registrations.map((reg) => (
                    <div key={reg.id} style={{ background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.08)", borderRadius:18, overflow:"hidden", display:"flex" }}>
                      <div style={{ width:5, background:"linear-gradient(180deg,#7c3aed,#db2777)", flexShrink:0 }} />
                      <div style={{ padding:"20px 24px", flex:1, display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:16 }}>
                        <div style={{ flex:1, minWidth:200 }}>
                          <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:6 }}>
                            <span style={{ background:"rgba(34,197,94,0.15)", color:"#4ade80", borderRadius:6, padding:"2px 8px", fontSize:11, fontWeight:700 }}>✓ {reg.status.toUpperCase()}</span>
                            <span style={{ color:"rgba(255,255,255,0.35)", fontSize:12 }}>{reg.ticketType}</span>
                          </div>
                          <h3 style={{ fontSize:17, fontWeight:700, marginBottom:6 }}>{reg.event.title}</h3>
                          <div style={{ display:"flex", gap:16, flexWrap:"wrap" }}>
                            <span style={{ color:"rgba(255,255,255,0.45)", fontSize:13 }}>📍 {reg.event.location}</span>
                            <span style={{ color:"rgba(255,255,255,0.45)", fontSize:13 }}>🗓 {new Date(reg.event.date).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}</span>
                            <span style={{ color:"rgba(255,255,255,0.45)", fontSize:13 }}>🎟 {reg.quantity} ticket{reg.quantity>1?"s":""}</span>
                          </div>
                        </div>
                        <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:8 }}>
                          <span style={{ fontWeight:800, fontSize:18, color:"#a78bfa" }}>{reg.totalAmount===0?"Free":`${reg.totalAmount} ETB`}</span>
                          <div style={{ display:"flex", gap:8 }}>
                            <button onClick={() => onViewDetails(reg.event.id)}
                              style={{ padding:"8px 14px", borderRadius:9, border:"1px solid rgba(255,255,255,0.1)", background:"rgba(255,255,255,0.05)", color:"rgba(255,255,255,0.6)", fontSize:12, fontWeight:600, cursor:"pointer", fontFamily:"inherit" }}>
                              View Event
                            </button>
                            <button onClick={() => setTicketModal(reg)}
                              style={{ padding:"8px 14px", borderRadius:9, border:"none", background:"linear-gradient(135deg,#7c3aed,#db2777)", color:"#fff", fontSize:12, fontWeight:600, cursor:"pointer", fontFamily:"inherit" }}>
                              🎟 View Ticket
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── WISHLIST ── */}
          {tab === "wishlist" && (
            <div>
              {wishlist.length === 0 ? (
                <Empty icon="❤️" text="Your wishlist is empty" sub="Save events you're interested in to find them easily later" />
              ) : (
                <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))", gap:16 }}>
                  {wishlist.map((event) => (
                    <div key={event.id} style={{ background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.08)", borderRadius:18, overflow:"hidden" }}>
                      <div style={{ height:3, background:"linear-gradient(90deg,#f472b6,#db2777)" }} />
                      <div style={{ padding:"18px 20px 20px" }}>
                        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:10 }}>
                          <h3 style={{ fontSize:16, fontWeight:700, flex:1, marginRight:8 }}>{event.title}</h3>
                          <button onClick={() => removeWishlist(event.id)}
                            style={{ background:"rgba(239,68,68,0.1)", border:"1px solid rgba(239,68,68,0.2)", color:"#f87171", borderRadius:8, padding:"4px 10px", fontSize:12, cursor:"pointer", fontFamily:"inherit", flexShrink:0 }}>
                            ✕ Remove
                          </button>
                        </div>
                        <p style={{ color:"rgba(255,255,255,0.4)", fontSize:13, marginBottom:12, display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical", overflow:"hidden" } as React.CSSProperties}>{event.description}</p>
                        <div style={{ display:"flex", flexDirection:"column", gap:4, marginBottom:14 }}>
                          <span style={{ color:"rgba(255,255,255,0.45)", fontSize:13 }}>📍 {event.location}</span>
                          <span style={{ color:"rgba(255,255,255,0.45)", fontSize:13 }}>🗓 {new Date(event.date).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}</span>
                          <span style={{ color:"#a78bfa", fontSize:13, fontWeight:700 }}>{event.price===0?"Free":`${event.price} ETB`}</span>
                        </div>
                        <div style={{ display:"flex", gap:8 }}>
                          <button onClick={() => toggleReminder(event.id)}
                            style={{ flex:1, padding:"9px", borderRadius:9, border:`1px solid ${reminders.has(event.id)?"rgba(251,191,36,0.4)":"rgba(255,255,255,0.1)"}`, background: reminders.has(event.id)?"rgba(251,191,36,0.1)":"rgba(255,255,255,0.04)", color: reminders.has(event.id)?"#fbbf24":"rgba(255,255,255,0.5)", fontSize:12, fontWeight:600, cursor:"pointer", fontFamily:"inherit" }}>
                            {reminders.has(event.id) ? "🔔 Reminded" : "🔔 Remind Me"}
                          </button>
                          <button onClick={() => onViewDetails(event.id)}
                            style={{ flex:1, padding:"9px", borderRadius:9, border:"none", background:"linear-gradient(135deg,#7c3aed,#db2777)", color:"#fff", fontSize:12, fontWeight:600, cursor:"pointer", fontFamily:"inherit" }}>
                            View Event
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── REMINDERS ── */}
          {tab === "reminders" && (
            <div>
              {reminders.size === 0 ? (
                <Empty icon="🔔" text="No reminders set" sub="Set reminders on events in your wishlist to get notified before they happen" />
              ) : (
                <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
                  {[...registrations.map(r=>r.event), ...wishlist]
                    .filter((e, i, arr) => reminders.has(e.id) && arr.findIndex(x=>x.id===e.id)===i)
                    .map((event) => {
                      const daysLeft = Math.ceil((new Date(event.date).getTime() - Date.now()) / 86400000);
                      return (
                        <div key={event.id} style={{ background:"rgba(255,255,255,0.04)", border:"1px solid rgba(251,191,36,0.2)", borderRadius:14, padding:"16px 20px", display:"flex", alignItems:"center", justifyContent:"space-between", gap:16 }}>
                          <div style={{ display:"flex", alignItems:"center", gap:14 }}>
                            <div style={{ width:40, height:40, borderRadius:10, background:"rgba(251,191,36,0.15)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:20, flexShrink:0 }}>🔔</div>
                            <div>
                              <p style={{ fontWeight:700, fontSize:15, marginBottom:3 }}>{event.title}</p>
                              <p style={{ color:"rgba(255,255,255,0.45)", fontSize:13 }}>
                                🗓 {new Date(event.date).toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric"})}
                              </p>
                            </div>
                          </div>
                          <div style={{ display:"flex", alignItems:"center", gap:12 }}>
                            <span style={{ background: daysLeft <= 3 ? "rgba(239,68,68,0.15)" : "rgba(251,191,36,0.15)", color: daysLeft <= 3 ? "#f87171" : "#fbbf24", borderRadius:8, padding:"4px 12px", fontSize:12, fontWeight:700, whiteSpace:"nowrap" }}>
                              {daysLeft < 0 ? "Past" : daysLeft === 0 ? "Today!" : `${daysLeft}d left`}
                            </span>
                            <button onClick={() => toggleReminder(event.id)}
                              style={{ padding:"7px 12px", borderRadius:8, border:"1px solid rgba(239,68,68,0.3)", background:"rgba(239,68,68,0.08)", color:"#f87171", fontSize:12, cursor:"pointer", fontFamily:"inherit" }}>
                              Remove
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}

          {/* ── PROFILE ── */}
          {tab === "profile" && (
            <ProfileTab
              registrations={registrations}
              wishlist={wishlist}
              reminders={reminders}
              onLogout={onLogout}
            />
          )}

        </div>
      )}
    </div>
  );
}

function Empty({ icon, text, sub }: { icon: string; text: string; sub: string }) {
  return (
    <div style={{ textAlign:"center", padding:"80px 0", color:"rgba(255,255,255,0.25)" }}>
      <div style={{ fontSize:48, marginBottom:16 }}>{icon}</div>
      <p style={{ fontSize:17, fontWeight:600, marginBottom:8, color:"rgba(255,255,255,0.4)" }}>{text}</p>
      <p style={{ fontSize:14 }}>{sub}</p>
    </div>
  );
}

function ProfileTab({
  registrations,
  wishlist,
  reminders,
  onLogout,
}: {
  registrations: any[];
  wishlist: any[];
  reminders: Set<string>;
  onLogout: () => void;
}) {
  const tokenData = (() => {
    try { return JSON.parse(atob((localStorage.getItem("token") || "").split(".")[1])); }
    catch { return {}; }
  })();

  const [name,  setName]  = useState(tokenData.name  || "");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg,   setMsg]   = useState("");

  // Load current profile phone
  useEffect(() => {
    API.get("/user/profile").then(r => {
      setPhone(r.data.phone || "");
      setName(r.data.name  || "");
    }).catch(() => {});
  }, []);

  const save = async () => {
    setSaving(true);
    setMsg("");
    try {
      await API.put("/user/profile", { name, phone });
      setMsg("✓ Profile updated!");
    } catch {
      setMsg("Failed to update profile");
    } finally {
      setSaving(false);
      setTimeout(() => setMsg(""), 3000);
    }
  };

  const inputSt: React.CSSProperties = {
    width: "100%", padding: "11px 14px", borderRadius: 10,
    background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)",
    color: "#fff", fontSize: 14, fontFamily: "inherit", boxSizing: "border-box", outline: "none",
  };

  return (
    <div style={{ maxWidth: 480 }}>
      <div style={{ background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.08)", borderRadius:20, padding:"28px", marginBottom:20 }}>
        {/* Avatar */}
        <div style={{ display:"flex", alignItems:"center", gap:16, marginBottom:24 }}>
          <div style={{ width:64, height:64, borderRadius:18, background:"linear-gradient(135deg,#7c3aed,#db2777)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:28, fontWeight:800 }}>
            {name?.[0]?.toUpperCase() || "U"}
          </div>
          <div>
            <p style={{ fontWeight:800, fontSize:18 }}>{name || "User"}</p>
            <p style={{ color:"rgba(255,255,255,0.4)", fontSize:13 }}>
              {phone ? `📱 ${phone}` : "No phone number set"}
            </p>
          </div>
        </div>

        {/* Editable fields */}
        <div style={{ display:"flex", flexDirection:"column", gap:14, marginBottom:20 }}>
          <div>
            <label style={{ display:"block", color:"rgba(255,255,255,0.4)", fontSize:11, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.6px", marginBottom:7 }}>Full Name</label>
            <input style={inputSt} value={name} onChange={e => setName(e.target.value)} placeholder="Your name" />
          </div>
          <div>
            <label style={{ display:"block", color:"rgba(255,255,255,0.4)", fontSize:11, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.6px", marginBottom:7 }}>
              Phone Number <span style={{ color:"#a78bfa" }}>(used for SMS notifications)</span>
            </label>
            <input style={inputSt} value={phone} onChange={e => setPhone(e.target.value)} placeholder="+251 9XX XXX XXXX" />
          </div>
        </div>

        {msg && (
          <p style={{ color: msg.startsWith("✓") ? "#4ade80" : "#f87171", fontSize:13, marginBottom:12 }}>{msg}</p>
        )}

        <button onClick={save} disabled={saving}
          style={{ width:"100%", padding:"12px", borderRadius:12, border:"none", background:"linear-gradient(135deg,#7c3aed,#db2777)", color:"#fff", fontWeight:700, fontSize:14, cursor:"pointer", fontFamily:"inherit", marginBottom:20 }}>
          {saving ? "Saving…" : "Save Changes"}
        </button>

        {/* Stats */}
        {[
          ["🎟 Tickets",   `${registrations.length} booked`],
          ["❤️ Wishlist",  `${wishlist.length} saved`],
          ["🔔 Reminders", `${reminders.size} active`],
        ].map(([label, value]) => (
          <div key={label} style={{ display:"flex", justifyContent:"space-between", padding:"12px 0", borderBottom:"1px solid rgba(255,255,255,0.06)" }}>
            <span style={{ color:"rgba(255,255,255,0.5)", fontSize:14 }}>{label}</span>
            <span style={{ fontWeight:600, fontSize:14 }}>{value}</span>
          </div>
        ))}
      </div>

      <button onClick={onLogout}
        style={{ width:"100%", padding:"13px", borderRadius:12, border:"1px solid rgba(239,68,68,0.3)", background:"rgba(239,68,68,0.08)", color:"#f87171", fontWeight:700, fontSize:14, cursor:"pointer", fontFamily:"inherit" }}>
        Sign Out
      </button>
    </div>
  );
}
