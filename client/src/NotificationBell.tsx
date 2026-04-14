import { useEffect, useState, useRef } from "react";
import API from "./services/api";

type Notification = {
  id: string;
  title: string;
  message: string;
  read: boolean;
  type: string;
  createdAt: string;
};

const TYPE_ICON: Record<string, string> = {
  info:     "ℹ️",
  promo:    "🎉",
  reminder: "🔔",
};

export default function NotificationBell() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const fetch = () => {
    API.get("/promo/notifications").then((r) => setNotifications(r.data)).catch(() => {});
  };

  useEffect(() => {
    fetch();
    const t = setInterval(fetch, 30000); // poll every 30s
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const unread = notifications.filter((n) => !n.read).length;

  const handleOpen = () => {
    setOpen((v) => !v);
    if (!open && unread > 0) {
      API.put("/promo/notifications/read").then(fetch).catch(() => {});
    }
  };

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button onClick={handleOpen}
        style={{ position: "relative", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, width: 38, height: 38, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontSize: 17 }}>
        🔔
        {unread > 0 && (
          <span style={{ position: "absolute", top: -4, right: -4, background: "#db2777", color: "#fff", borderRadius: "50%", width: 18, height: 18, fontSize: 10, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div style={{ position: "absolute", top: 46, right: 0, width: 320, background: "#0f0f18", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 16, boxShadow: "0 16px 48px rgba(0,0,0,0.6)", zIndex: 200, overflow: "hidden" }}>
          <div style={{ padding: "14px 16px", borderBottom: "1px solid rgba(255,255,255,0.07)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontWeight: 700, fontSize: 14, color: "#fff" }}>Notifications</span>
            {unread > 0 && <span style={{ background: "rgba(219,39,119,0.2)", color: "#f472b6", borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 700 }}>{unread} new</span>}
          </div>
          <div style={{ maxHeight: 360, overflowY: "auto" }}>
            {notifications.length === 0 ? (
              <div style={{ padding: "32px 16px", textAlign: "center", color: "rgba(255,255,255,0.3)", fontSize: 13 }}>No notifications yet</div>
            ) : (
              notifications.map((n) => (
                <div key={n.id} style={{ padding: "12px 16px", borderBottom: "1px solid rgba(255,255,255,0.05)", background: n.read ? "transparent" : "rgba(124,58,237,0.06)", display: "flex", gap: 12, alignItems: "flex-start" }}>
                  <span style={{ fontSize: 18, flexShrink: 0, marginTop: 1 }}>{TYPE_ICON[n.type] || "📢"}</span>
                  <div>
                    <p style={{ margin: "0 0 3px", fontWeight: 600, fontSize: 13, color: n.read ? "rgba(255,255,255,0.6)" : "#fff" }}>{n.title}</p>
                    <p style={{ margin: "0 0 4px", fontSize: 12, color: "rgba(255,255,255,0.4)", lineHeight: 1.5 }}>{n.message}</p>
                    <p style={{ margin: 0, fontSize: 11, color: "rgba(255,255,255,0.25)" }}>{new Date(n.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
