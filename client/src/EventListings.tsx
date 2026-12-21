import { useEffect, useState, useCallback } from "react";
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
  { label: "All",          icon: "✨", key: "all" },
  { label: "Music",        icon: "🎵", key: "music" },
  { label: "Business",     icon: "💼", key: "business" },
  { label: "Sports",       icon: "🏃", key: "sports" },
  { label: "Weddings",     icon: "💍", key: "wedding" },
  { label: "Conferences",  icon: "🎤", key: "conference" },
  { label: "Art",          icon: "🎨", key: "art" },
];

const SORT_OPTIONS = [
  { label: "Upcoming",        value: "upcoming" },
  { label: "Popular",         value: "popular" },
  { label: "Cheapest",        value: "cheapest" },
  { label: "Most Expensive",  value: "expensive" },
  { label: "Newest",          value: "newest" },
];

const EVENT_IMAGES: Record<string, string> = {
  music:      "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=400&q=70",
  business:   "https://images.unsplash.com/photo-1515187029135-18ee286d815b?w=400&q=70",
  sports:     "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=400&q=70",
  wedding:    "https://images.unsplash.com/photo-1519741497674-611481863552?w=400&q=70",
  conference: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=400&q=70",
  art:        "https://images.unsplash.com/photo-1531243269054-5ebf6f34081e?w=400&q=70",
  all:        "https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?w=400&q=70",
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

export default function EventListings({
  onRegister,
  registered,
  onViewDetails,
}: {
  onRegister: (id: string) => void;
  registered: Set<string>;
  onViewDetails: (id: string) => void;
}) {
  const [events,       setEvents]       = useState<Event[]>([]);
  const [loading,      setLoading]      = useState(false);
  const [wishlist,     setWishlist]     = useState<Set<string>>(new Set());
  const [bookingEvent, setBookingEvent] = useState<Event | null>(null);

  // Filters
  const [search,      setSearch]      = useState("");
  const [category,    setCategory]    = useState("all");
  const [location,    setLocation]    = useState("");
  const [date,        setDate]        = useState("");
  const [minPrice,    setMinPrice]    = useState("");
  const [maxPrice,    setMaxPrice]    = useState("");
  const [sort,        setSort]        = useState("upcoming");
  const [showFilters, setShowFilters] = useState(false);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (search)             params.q        = search;
      if (category !== "all") params.category = category;
      if (location)           params.location = location;
      if (date)               params.date     = date;
      if (minPrice)           params.minPrice = minPrice;
      if (maxPrice)           params.maxPrice = maxPrice;
      if (sort !== "upcoming") params.sort    = sort;
      const res = await API.get("/events", { params });
      setEvents(res.data);
    } finally {
      setLoading(false);
    }
  }, [search, category, location, date, minPrice, maxPrice, sort]);

  useEffect(() => {
    const t = setTimeout(fetchEvents, 350);
    return () => clearTimeout(t);
  }, [fetchEvents]);

  useEffect(() => {
    API.get("/wishlist").then((r) =>
      setWishlist(new Set(r.data.map((e: Event) => e.id)))
    );
  }, []);

  const toggleWishlist = async (id: string) => {
    if (wishlist.has(id)) {
      await API.delete(`/wishlist/${id}`);
      setWishlist((p) => { const n = new Set(p); n.delete(id); return n; });
    } else {
      await API.post(`/wishlist/${id}`, {});
      setWishlist((p) => new Set([...p, id]));
    }
  };

  const clearFilters = () => {
    setSearch(""); setCategory("all"); setLocation("");
    setDate(""); setMinPrice(""); setMaxPrice(""); setSort("upcoming");
  };

  const hasFilters = !!(search || category !== "all" || location || date || minPrice || maxPrice || sort !== "upcoming");

  return (
    <>
      <div style={{ minHeight: "100vh", background: "#07090f", color: "#fff", fontFamily: "'Inter',system-ui,sans-serif" }}>
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
          @keyframes spin{to{transform:rotate(360deg)}}
          @keyframes fadeUp{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:translateY(0)}}
          .ecard:hover{transform:translateY(-4px)!important;box-shadow:0 16px 48px rgba(0,0,0,0.5)!important}
          input:focus,select:focus{outline:none;border-color:rgba(124,58,237,0.6)!important;box-shadow:0 0 0 3px rgba(124,58,237,0.15)!important}
          input::placeholder{color:rgba(255,255,255,0.2)}
        `}</style>

        {/* PAGE HEADER */}
        <div style={{ padding: "48px 48px 0", maxWidth: 1200, margin: "0 auto" }}>
          <h1 style={{ fontSize: 36, fontWeight: 800, letterSpacing: "-0.8px", marginBottom: 6 }}>Discover Events</h1>
          <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 15, marginBottom: 32 }}>
            Browse events — filter by location, date, category or price.
          </p>

          {/* SEARCH + SORT */}
          <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
            <div style={{ flex: 1, minWidth: 220, position: "relative" }}>
              <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", fontSize: 15, pointerEvents: "none" }}>🔍</span>
              <input value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Search events..."
                style={{ width: "100%", padding: "12px 14px 12px 42px", borderRadius: 12, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 14, fontFamily: "inherit", boxSizing: "border-box" }} />
            </div>

            <select value={sort} onChange={(e) => setSort(e.target.value)}
              style={{ padding: "12px 16px", borderRadius: 12, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 14, fontFamily: "inherit", cursor: "pointer", minWidth: 160 }}>
              {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value} style={{ background: "#1a1a2e" }}>{o.label}</option>)}
            </select>

            <button onClick={() => setShowFilters(!showFilters)}
              style={{ padding: "12px 20px", borderRadius: 12, border: `1px solid ${showFilters ? "rgba(124,58,237,0.6)" : "rgba(255,255,255,0.1)"}`, background: showFilters ? "rgba(124,58,237,0.15)" : "rgba(255,255,255,0.05)", color: showFilters ? "#a78bfa" : "rgba(255,255,255,0.6)", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
              ⚙️ Filters {hasFilters && <span style={{ background: "#7c3aed", color: "#fff", borderRadius: "50%", width: 18, height: 18, fontSize: 11, display: "inline-flex", alignItems: "center", justifyContent: "center", marginLeft: 6 }}>!</span>}
            </button>

            {hasFilters && (
              <button onClick={clearFilters}
                style={{ padding: "12px 16px", borderRadius: 12, border: "1px solid rgba(239,68,68,0.3)", background: "rgba(239,68,68,0.08)", color: "#f87171", fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>
                Clear
              </button>
            )}
          </div>

          {/* FILTER PANEL */}
          {showFilters && (
            <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 16, padding: "24px", marginBottom: 24, display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))", gap: 16, animation: "fadeUp 0.2s ease" }}>
              <FilterField label="Location" icon="📍">
                <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Addis Ababa" style={inputStyle} />
              </FilterField>
              <FilterField label="Date" icon="🗓">
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ ...inputStyle, colorScheme: "dark" }} />
              </FilterField>
              <FilterField label="Min Price (ETB)" icon="💰">
                <input type="number" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} placeholder="0" style={inputStyle} />
              </FilterField>
              <FilterField label="Max Price (ETB)" icon="💰">
                <input type="number" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="Any" style={inputStyle} />
              </FilterField>
            </div>
          )}

          {/* CATEGORY PILLS */}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 32 }}>
            {CATEGORIES.map((c) => (
              <button key={c.key} onClick={() => setCategory(c.key)}
                style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", borderRadius: 100, border: `1px solid ${category === c.key ? "rgba(124,58,237,0.6)" : "rgba(255,255,255,0.08)"}`, background: category === c.key ? "rgba(124,58,237,0.2)" : "rgba(255,255,255,0.04)", color: category === c.key ? "#a78bfa" : "rgba(255,255,255,0.5)", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", transition: "all 0.2s" }}>
                {c.icon} {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* EVENT GRID */}
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 48px 80px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
            <span style={{ color: "rgba(255,255,255,0.4)", fontSize: 14 }}>
              {loading ? "Loading..." : `${events.length} event${events.length !== 1 ? "s" : ""} found`}
            </span>
          </div>

          {loading ? (
            <div style={{ display: "flex", justifyContent: "center", padding: "80px 0" }}>
              <div style={{ width: 36, height: 36, border: "3px solid rgba(124,58,237,0.3)", borderTopColor: "#7c3aed", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
            </div>
          ) : events.length === 0 ? (
            <div style={{ textAlign: "center", padding: "80px 0", color: "rgba(255,255,255,0.25)" }}>
              <div style={{ fontSize: 48, marginBottom: 16 }}>🔍</div>
              <p style={{ fontSize: 16, marginBottom: 8 }}>No events match your filters.</p>
              <button onClick={clearFilters} style={{ marginTop: 12, padding: "10px 24px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#7c3aed,#db2777)", color: "#fff", fontWeight: 600, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>
                Clear Filters
              </button>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(320px,1fr))", gap: 24 }}>
              {events.map((event) => {
                const isReg  = registered.has(event.id);
                const catKey  = getCategoryKey(event);
                const catInfo = CATEGORIES.find(c => c.key === catKey) || CATEGORIES[0];
                const imgUrl  = EVENT_IMAGES[catKey] || EVENT_IMAGES.all;

                return (
                  <div key={event.id} className="ecard"
                    style={{ background: "rgba(255,255,255,0.04)", border: `1px solid ${isReg ? "rgba(124,58,237,0.35)" : "rgba(255,255,255,0.07)"}`, borderRadius: 20, overflow: "hidden", transition: "transform 0.25s,box-shadow 0.25s" }}>

                    {/* Image */}
                    <div style={{ position: "relative", height: 160, overflow: "hidden" }}>
                      <img src={imgUrl} alt={event.title}
                        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                        onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top,rgba(7,9,15,0.8),transparent)" }} />
                      <div style={{ position: "absolute", top: 12, left: 12, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(8px)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 8, padding: "4px 10px", fontSize: 12, fontWeight: 600, color: "#fff" }}>
                        {catInfo.icon} {catInfo.label}
                      </div>
                      <div style={{ position: "absolute", top: 12, right: 12, background: event.price === 0 ? "rgba(34,197,94,0.85)" : "rgba(124,58,237,0.85)", backdropFilter: "blur(8px)", borderRadius: 8, padding: "4px 10px", fontSize: 12, fontWeight: 700, color: "#fff" }}>
                        {event.price === 0 ? "Free" : `${event.price} ETB`}
                      </div>
                      {event._count && event._count.registrations > 0 && (
                        <div style={{ position: "absolute", bottom: 10, right: 12, fontSize: 12, color: "rgba(255,255,255,0.7)" }}>
                          👥 {event._count.registrations}
                        </div>
                      )}
                    </div>

                    {/* Content */}
                    <div style={{ padding: "18px 20px 20px" }}>
                      <h3 style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.3px", marginBottom: 8, lineHeight: 1.3 }}>{event.title}</h3>
                      <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 13, lineHeight: 1.6, marginBottom: 14, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" } as React.CSSProperties}>
                        {event.description}
                      </p>
                      <div style={{ display: "flex", flexDirection: "column", gap: 5, marginBottom: 16 }}>
                        <span style={{ color: "rgba(255,255,255,0.45)", fontSize: 13 }}>📍 {event.location}</span>
                        <span style={{ color: "rgba(255,255,255,0.45)", fontSize: 13 }}>
                          🗓 {new Date(event.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
                        </span>
                      </div>

                      {/* Action buttons */}
                      <div style={{ display: "flex", gap: 8 }}>
                        {/* Wishlist */}
                        <button onClick={() => toggleWishlist(event.id)}
                          style={{ width: 40, padding: "11px 0", borderRadius: 10, border: `1px solid ${wishlist.has(event.id) ? "rgba(244,114,182,0.5)" : "rgba(255,255,255,0.1)"}`, background: wishlist.has(event.id) ? "rgba(244,114,182,0.12)" : "rgba(255,255,255,0.04)", color: wishlist.has(event.id) ? "#f472b6" : "rgba(255,255,255,0.4)", fontSize: 16, cursor: "pointer", flexShrink: 0, transition: "all 0.2s" }}>
                          {wishlist.has(event.id) ? "❤️" : "🤍"}
                        </button>

                        {/* View Details */}
                        <button onClick={() => onViewDetails(event.id)}
                          style={{ flex: 1, padding: "11px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.7)", fontWeight: 600, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>
                          View Details
                        </button>

                        {/* Book Now — opens BookingModal */}
                        <button
                          disabled={isReg}
                          onClick={() => { if (!isReg) setBookingEvent(event); }}
                          style={{ flex: 1, padding: "11px", borderRadius: 10, border: isReg ? "1px solid rgba(34,197,94,0.3)" : "none", background: isReg ? "rgba(34,197,94,0.12)" : "linear-gradient(135deg,#7c3aed,#db2777)", color: isReg ? "#4ade80" : "#fff", fontWeight: 600, fontSize: 13, cursor: isReg ? "default" : "pointer", fontFamily: "inherit", boxShadow: isReg ? "none" : "0 4px 16px rgba(124,58,237,0.3)" }}>
                          {isReg ? "✓ Registered" : "Book Now"}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Booking Modal */}
      {bookingEvent && (
        <BookingModal
          event={bookingEvent}
          onClose={() => setBookingEvent(null)}
          onSuccess={() => {
            onRegister(bookingEvent.id);
            setBookingEvent(null);
            fetchEvents(); // refresh counts
          }}
        />
      )}
    </>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%", padding: "10px 12px", borderRadius: 10,
  background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)",
  color: "#fff", fontSize: 13, fontFamily: "inherit", boxSizing: "border-box",
};

function FilterField({ label, icon, children }: { label: string; icon: string; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ display: "block", color: "rgba(255,255,255,0.4)", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.6px", marginBottom: 8 }}>
        {icon} {label}
      </label>
      {children}
    </div>
  );
}
