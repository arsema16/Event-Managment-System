import { useEffect, useState } from "react";
import API from "./services/api";
import BookingModal from "./BookingModal";

type Event = {
  id: string;
  title: string;
  description: string;
  date: string;
  location: string;
  price: number;
  _count?: { registrations: number };
};

const CATEGORIES = [
  { label: "All", icon: "✨", key: "all" },
  { label: "Music", icon: "🎵", key: "music" },
  { label: "Business", icon: "💼", key: "business" },
  { label: "Sports", icon: "🏃", key: "sports" },
  { label: "Weddings", icon: "💍", key: "wedding" },
  { label: "Conferences", icon: "🎤", key: "conference" },
  { label: "Art", icon: "🎨", key: "art" },
];

const EVENT_IMAGES: Record<string, string[]> = {
  music:      ["https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=1200&q=80","https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=600&q=70","https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=600&q=70","https://images.unsplash.com/photo-1429962714451-bb934ecdc4ec?w=600&q=70"],
  business:   ["https://images.unsplash.com/photo-1515187029135-18ee286d815b?w=1200&q=80","https://images.unsplash.com/photo-1556761175-4b46a572b786?w=600&q=70","https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=600&q=70","https://images.unsplash.com/photo-1560439514-4e9645039924?w=600&q=70"],
  sports:     ["https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=1200&q=80","https://images.unsplash.com/photo-1517649763962-0c623066013b?w=600&q=70","https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=600&q=70","https://images.unsplash.com/photo-1552674605-db6ffd4facb5?w=600&q=70"],
  wedding:    ["https://images.unsplash.com/photo-1519741497674-611481863552?w=1200&q=80","https://images.unsplash.com/photo-1511285560929-80b456fea0bc?w=600&q=70","https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?w=600&q=70","https://images.unsplash.com/photo-1606800052052-a08af7148866?w=600&q=70"],
  conference: ["https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&q=80","https://images.unsplash.com/photo-1475721027785-f74eccf877e2?w=600&q=70","https://images.unsplash.com/photo-1505373877841-8d25f7d46678?w=600&q=70","https://images.unsplash.com/photo-1591115765373-5207764f72e7?w=600&q=70"],
  art:        ["https://images.unsplash.com/photo-1531243269054-5ebf6f34081e?w=1200&q=80","https://images.unsplash.com/photo-1460661419201-fd4cecdf8a8b?w=600&q=70","https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=600&q=70","https://images.unsplash.com/photo-1578926288207-a90a5366759d?w=600&q=70"],
  all:        ["https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?w=1200&q=80","https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=600&q=70","https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=600&q=70","https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?w=600&q=70"],
};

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


export default function EventDetails({
  eventId,
  registered,
  onRegister,
  onBack,
}: {
  eventId: string;
  registered: Set<string>;
  onRegister: (id: string) => void;
  onBack: () => void;
}) {
  const [event, setEvent]           = useState<Event | null>(null);
  const [loading, setLoading]       = useState(true);
  const [showBooking, setShowBooking] = useState(false);
  const [galleryIdx, setGalleryIdx] = useState(0);
  const [lightbox, setLightbox]     = useState<string | null>(null);

  useEffect(() => {
    API.get(`/events/${eventId}`)
      .then((r) => setEvent(r.data))
      .finally(() => setLoading(false));
  }, [eventId]);

  const handleBook = async () => {
    setShowBooking(true);
  };

  if (loading) return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"center", minHeight:"60vh" }}>
      <div style={{ width:40, height:40, border:"3px solid rgba(124,58,237,0.3)", borderTopColor:"#7c3aed", borderRadius:"50%", animation:"spin 0.8s linear infinite" }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  if (!event) return (
    <div style={{ textAlign:"center", padding:"80px 0", color:"rgba(255,255,255,0.3)" }}>
      <p>Event not found.</p>
      <button onClick={onBack} style={backBtnStyle}>← Go Back</button>
    </div>
  );

  const catKey  = getCategoryKey(event);
  const catInfo = CATEGORIES.find(c => c.key === catKey) || CATEGORIES[0];
  const images  = EVENT_IMAGES[catKey] || EVENT_IMAGES.all;
  const isReg   = registered.has(event.id);
  const eventDate = new Date(event.date);

  return (
    <>
    <div style={{ background:"#07090f", color:"#fff", fontFamily:"'Inter',system-ui,sans-serif", minHeight:"100vh" }}>
      <style>{`
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        .gallery-thumb:hover{opacity:1!important;transform:scale(1.03)}
        .ticket-card:hover{border-color:rgba(124,58,237,0.5)!important}
      `}</style>

      {/* Lightbox */}
      {lightbox && (
        <div onClick={() => setLightbox(null)} style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.92)", zIndex:1000, display:"flex", alignItems:"center", justifyContent:"center", animation:"fadeIn 0.2s ease", cursor:"zoom-out" }}>
          <img src={lightbox} style={{ maxWidth:"90vw", maxHeight:"90vh", borderRadius:12, objectFit:"contain" }} />
          <button onClick={() => setLightbox(null)} style={{ position:"absolute", top:24, right:24, background:"rgba(255,255,255,0.1)", border:"none", color:"#fff", fontSize:24, width:44, height:44, borderRadius:"50%", cursor:"pointer" }}>✕</button>
        </div>
      )}

      {/* Back button */}
      <div style={{ padding:"24px 48px 0" }}>
        <button onClick={onBack} style={backBtnStyle}>← Back to Events</button>
      </div>

      {/* ── HERO IMAGE ── */}
      <div style={{ position:"relative", height:420, margin:"24px 48px 0", borderRadius:24, overflow:"hidden" }}>
        <img src={images[galleryIdx]} alt={event.title}
          style={{ width:"100%", height:"100%", objectFit:"cover", display:"block", transition:"opacity 0.3s" }} />
        <div style={{ position:"absolute", inset:0, background:"linear-gradient(to top,rgba(7,9,15,0.85) 0%,rgba(7,9,15,0.2) 60%,transparent 100%)" }} />

        {/* Category + registrations */}
        <div style={{ position:"absolute", top:20, left:20, display:"flex", gap:10 }}>
          <div style={{ background:"rgba(0,0,0,0.6)", backdropFilter:"blur(10px)", border:"1px solid rgba(255,255,255,0.15)", borderRadius:10, padding:"6px 14px", fontSize:13, fontWeight:600 }}>
            {catInfo.icon} {catInfo.label}
          </div>
          {event._count && event._count.registrations > 0 && (
            <div style={{ background:"rgba(0,0,0,0.6)", backdropFilter:"blur(10px)", border:"1px solid rgba(255,255,255,0.15)", borderRadius:10, padding:"6px 14px", fontSize:13, fontWeight:600 }}>
              👥 {event._count.registrations} registered
            </div>
          )}
        </div>

        {/* Price */}
        <div style={{ position:"absolute", top:20, right:20, background: event.price===0 ? "rgba(34,197,94,0.9)" : "rgba(124,58,237,0.9)", backdropFilter:"blur(10px)", borderRadius:10, padding:"6px 16px", fontSize:14, fontWeight:800 }}>
          {event.price===0 ? "Free" : `${event.price} ETB`}
        </div>

        {/* Title overlay */}
        <div style={{ position:"absolute", bottom:28, left:32, right:32 }}>
          <h1 style={{ fontSize:38, fontWeight:800, letterSpacing:"-1px", lineHeight:1.15, marginBottom:10, textShadow:"0 2px 20px rgba(0,0,0,0.5)" }}>{event.title}</h1>
          <div style={{ display:"flex", gap:20, flexWrap:"wrap" }}>
            <span style={{ color:"rgba(255,255,255,0.8)", fontSize:15 }}>
              🗓 {eventDate.toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric",year:"numeric"})} at {eventDate.toLocaleTimeString("en-US",{hour:"2-digit",minute:"2-digit"})}
            </span>
            <span style={{ color:"rgba(255,255,255,0.8)", fontSize:15 }}>📍 {event.location}</span>
          </div>
        </div>
      </div>

      {/* ── MAIN CONTENT ── */}
      <div style={{ maxWidth:1200, margin:"0 auto", padding:"40px 48px 80px", display:"grid", gridTemplateColumns:"1fr 360px", gap:40, alignItems:"start" }}>

        {/* LEFT COLUMN */}
        <div>
          {/* Description */}
          <Section title="About This Event">
            <p style={{ color:"rgba(255,255,255,0.6)", fontSize:15, lineHeight:1.8 }}>{event.description}</p>
          </Section>

          {/* Date & Time */}
          <Section title="Date & Time">
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
              <InfoCard icon="📅" label="Date" value={eventDate.toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric",year:"numeric"})} />
              <InfoCard icon="⏰" label="Time" value={eventDate.toLocaleTimeString("en-US",{hour:"2-digit",minute:"2-digit"})} />
            </div>
          </Section>

          {/* Venue */}
          <Section title="Venue & Location">
            <div style={{ background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.08)", borderRadius:16, overflow:"hidden" }}>
              {/* Map placeholder */}
              <div style={{ height:200, background:"linear-gradient(135deg,rgba(124,58,237,0.1),rgba(219,39,119,0.08))", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", borderBottom:"1px solid rgba(255,255,255,0.06)", position:"relative" }}>
                <div style={{ fontSize:40, marginBottom:8 }}>🗺️</div>
                <p style={{ color:"rgba(255,255,255,0.4)", fontSize:13 }}>Map view</p>
                <a href={`https://www.google.com/maps/search/${encodeURIComponent(event.location)}`} target="_blank" rel="noreferrer"
                  style={{ position:"absolute", bottom:12, right:12, padding:"6px 14px", borderRadius:8, background:"rgba(124,58,237,0.3)", border:"1px solid rgba(124,58,237,0.4)", color:"#a78bfa", fontSize:12, fontWeight:600, textDecoration:"none" }}>
                  Open in Maps ↗
                </a>
              </div>
              <div style={{ padding:"16px 20px" }}>
                <p style={{ fontWeight:700, fontSize:15, marginBottom:4 }}>{event.location}</p>
                <p style={{ color:"rgba(255,255,255,0.4)", fontSize:13 }}>Click "Open in Maps" to get directions</p>
              </div>
            </div>
          </Section>

          {/* Image Gallery */}
          <Section title="Gallery">
            <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:10 }}>
              {images.map((img, i) => (
                <div key={i} onClick={() => setLightbox(img)}
                  className="gallery-thumb"
                  style={{ height:100, borderRadius:12, overflow:"hidden", cursor:"zoom-in", opacity: galleryIdx===i ? 1 : 0.65, transition:"all 0.2s", border: galleryIdx===i ? "2px solid #7c3aed" : "2px solid transparent" }}
                  onMouseEnter={() => setGalleryIdx(i)}>
                  <img src={img} alt="" style={{ width:"100%", height:"100%", objectFit:"cover", display:"block" }} />
                </div>
              ))}
            </div>
            <p style={{ color:"rgba(255,255,255,0.3)", fontSize:12, marginTop:8 }}>Click any image to enlarge</p>
          </Section>

          {/* Organizer */}
          <Section title="Organizer">
            <div style={{ display:"flex", alignItems:"center", gap:16, background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.08)", borderRadius:16, padding:"20px" }}>
              <div style={{ width:52, height:52, borderRadius:14, background:"linear-gradient(135deg,#7c3aed,#db2777)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:22, flexShrink:0 }}>🏢</div>
              <div>
                <p style={{ fontWeight:700, fontSize:16, marginBottom:3 }}>EventFlow Organizers</p>
                <p style={{ color:"rgba(255,255,255,0.4)", fontSize:13, marginBottom:8 }}>Professional event management team</p>
                <div style={{ display:"flex", gap:8 }}>
                  <span style={{ background:"rgba(34,197,94,0.15)", color:"#4ade80", borderRadius:6, padding:"2px 10px", fontSize:12, fontWeight:600 }}>✓ Verified</span>
                  <span style={{ color:"rgba(255,255,255,0.35)", fontSize:12 }}>⭐ 4.9 rating</span>
                </div>
              </div>
            </div>
          </Section>
        </div>

        {/* RIGHT COLUMN — Booking */}
        <div style={{ position:"sticky", top:80 }}>
          <div style={{ background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.08)", borderRadius:20, padding:"28px", boxShadow:"0 20px 60px rgba(0,0,0,0.4)" }}>
            <h3 style={{ fontSize:18, fontWeight:800, marginBottom:8, letterSpacing:"-0.3px" }}>Book Your Ticket</h3>
            <p style={{ color:"rgba(255,255,255,0.4)", fontSize:13, marginBottom:20 }}>Choose from General, VIP or Early Bird tickets with secure payment.</p>

            <div style={{ display:"flex", flexDirection:"column", gap:8, marginBottom:24 }}>
              {[["🎟️","General Admission",`${event.price} ETB`],["⭐","VIP",`${Math.round(event.price*2.5)} ETB`],["🐦","Early Bird",`${Math.round(event.price*0.7)} ETB`]].map(([icon,type,price]) => (
                <div key={type} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 14px", borderRadius:10, background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.07)" }}>
                  <span style={{ fontSize:13, color:"rgba(255,255,255,0.7)" }}>{icon} {type}</span>
                  <span style={{ fontSize:13, fontWeight:700, color:"#a78bfa" }}>{event.price===0?"Free":price}</span>
                </div>
              ))}
            </div>

            <button disabled={isReg} onClick={handleBook}
              style={{ width:"100%", padding:"14px", borderRadius:12, border: isReg ? "1px solid rgba(34,197,94,0.3)" : "none",
                background: isReg ? "rgba(34,197,94,0.12)" : "linear-gradient(135deg,#7c3aed,#db2777)",
                color: isReg ? "#4ade80" : "#fff", fontWeight:700, fontSize:15,
                cursor: isReg ? "default" : "pointer", fontFamily:"inherit",
                boxShadow: isReg ? "none" : "0 4px 20px rgba(124,58,237,0.4)" } as React.CSSProperties}>
              {isReg ? "✓ Already Registered" : "Book Ticket →"}
            </button>

            {!isReg && (
              <p style={{ textAlign:"center", color:"rgba(255,255,255,0.25)", fontSize:12, marginTop:12 }}>
                🔒 Secure booking · Instant e-ticket
              </p>
            )}
          </div>
        </div>
      </div>
    </div>

    {/* Booking Modal */}
    {showBooking && (
      <BookingModal
        event={event}
        onClose={() => setShowBooking(false)}
        onSuccess={() => {
          onRegister(event.id);
          setShowBooking(false);
        }}
      />
    )}
    </>
  );
}

const backBtnStyle: React.CSSProperties = {
  background:"none", border:"1px solid rgba(255,255,255,0.1)", color:"rgba(255,255,255,0.5)",
  padding:"8px 16px", borderRadius:9, fontSize:13, cursor:"pointer", fontFamily:"inherit", fontWeight:500,
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom:36 }}>
      <h2 style={{ fontSize:18, fontWeight:800, letterSpacing:"-0.3px", marginBottom:16, paddingBottom:12, borderBottom:"1px solid rgba(255,255,255,0.06)" }}>{title}</h2>
      {children}
    </div>
  );
}

function InfoCard({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div style={{ background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.08)", borderRadius:14, padding:"16px 18px" }}>
      <div style={{ fontSize:22, marginBottom:8 }}>{icon}</div>
      <div style={{ color:"rgba(255,255,255,0.4)", fontSize:11, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.6px", marginBottom:4 }}>{label}</div>
      <div style={{ fontWeight:600, fontSize:14 }}>{value}</div>
    </div>
  );
}
