import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import API from "./services/api";
import PaymentAdapter, { type PaymentResult } from "./components/PaymentAdapter";

type Event = {
  id: string;
  title: string;
  date: string;
  location: string;
  price: number;
};

type Registration = {
  id: string;
  ticketCode: string;
  ticketType: string;
  quantity: number;
  totalAmount: number;
  paymentMethod: string;
  status: string;
  createdAt: string;
  event: Event;
  user: { name: string; email: string };
};

const TICKET_TYPES = [
  { type: "General Admission", multiplier: 1,   icon: "🎟️", perks: ["Entry to main event", "Access to common areas"] },
  { type: "VIP",               multiplier: 2.5, icon: "⭐", perks: ["Priority entry", "VIP lounge", "Complimentary drinks", "Meet & greet"] },
  { type: "Early Bird",        multiplier: 0.7, icon: "🐦", perks: ["Entry to main event", "Early access (30 min before)"] },
];

type Step = "select" | "payment" | "processing" | "confirmed";

export default function BookingModal({
  event,
  onClose,
  onSuccess,
}: {
  event: Event;
  onClose: () => void;
  onSuccess: (reg: Registration) => void;
}) {
  const [step, setStep]               = useState<Step>("select");
  const [ticketIdx, setTicketIdx]     = useState(0);
  const [quantity, setQuantity]       = useState(1);
  const [registration, setRegistration] = useState<Registration | null>(null);
  const [txRef, setTxRef]             = useState("");
  const [discountCode, setDiscountCode] = useState("");
  const [discountPct, setDiscountPct]   = useState(0);
  const [discountMsg, setDiscountMsg]   = useState("");
  const [error, setError]             = useState("");

  const ticket      = TICKET_TYPES[ticketIdx];
  const unitPrice   = event.price === 0 ? 0 : Math.round(event.price * ticket.multiplier);
  const baseTotal   = unitPrice * quantity;
  const totalAmount = discountPct > 0 ? Math.round(baseTotal * (1 - discountPct / 100)) : baseTotal;

  const applyDiscount = async () => {
    if (!discountCode.trim()) return;
    try {
      const r = await API.post("/promo/discounts/validate", { code: discountCode });
      setDiscountPct(r.data.discount);
      setDiscountMsg(`✓ ${r.data.discount}% discount applied!`);
    } catch (e: any) {
      setDiscountMsg(e.response?.data?.error || "Invalid code");
      setDiscountPct(0);
    }
  };

  // Called by PaymentAdapter after sandbox payment succeeds
  const handlePaymentSuccess = async (result: PaymentResult) => {
    setTxRef(result.txRef);
    setStep("processing");
    try {
      const res = await API.post(`/events/${event.id}/register`, {
        ticketType: ticket.type,
        quantity,
        paymentMethod: result.method,
        txRef: result.txRef,
      });
      setRegistration(res.data);
      setStep("confirmed");
      onSuccess(res.data);
    } catch (e: any) {
      setError(e.response?.data?.error || "Booking failed");
      setStep("payment");
    }
  };

  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)" }} />

      <div style={{ position: "relative", width: "100%", maxWidth: step === "confirmed" ? 480 : 560, background: "#0f0f18", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 24, overflow: "hidden", boxShadow: "0 32px 80px rgba(0,0,0,0.8)", maxHeight: "90vh", overflowY: "auto" }}>
        <style>{`
          @keyframes spin{to{transform:rotate(360deg)}}
          @keyframes fadeIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
          input:focus{outline:none;border-color:rgba(124,58,237,0.6)!important;box-shadow:0 0 0 3px rgba(124,58,237,0.15)!important}
          input::placeholder{color:rgba(255,255,255,0.2)}
        `}</style>

        <div style={{ height: 4, background: "linear-gradient(90deg,#7c3aed,#db2777)" }} />

        {/* ── STEP: SELECT ── */}
        {step === "select" && (
          <div style={{ padding: "28px 32px", animation: "fadeIn 0.3s ease" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24 }}>
              <div>
                <h2 style={{ fontSize: 20, fontWeight: 800, color: "#fff", marginBottom: 4 }}>Select Tickets</h2>
                <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 13 }}>{event.title}</p>
              </div>
              <button onClick={onClose} style={{ background: "rgba(255,255,255,0.08)", border: "none", color: "#fff", width: 32, height: 32, borderRadius: "50%", cursor: "pointer", fontSize: 16 }}>✕</button>
            </div>

            {/* Ticket types */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 24 }}>
              {TICKET_TYPES.map((t, i) => {
                const price = event.price === 0 ? 0 : Math.round(event.price * t.multiplier);
                return (
                  <div key={i} onClick={() => setTicketIdx(i)}
                    style={{ padding: "16px", borderRadius: 14, border: `1px solid ${ticketIdx === i ? "rgba(124,58,237,0.7)" : "rgba(255,255,255,0.08)"}`, background: ticketIdx === i ? "rgba(124,58,237,0.1)" : "rgba(255,255,255,0.03)", cursor: "pointer", transition: "all 0.2s" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ fontSize: 20 }}>{t.icon}</span>
                        <span style={{ fontWeight: 700, fontSize: 15, color: "#fff" }}>{t.type}</span>
                        {ticketIdx === i && <span style={{ background: "rgba(124,58,237,0.3)", color: "#a78bfa", borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 700 }}>Selected</span>}
                      </div>
                      <span style={{ fontWeight: 800, fontSize: 16, color: ticketIdx === i ? "#a78bfa" : "#fff" }}>
                        {price === 0 ? "Free" : `${price} ETB`}
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {t.perks.map((p, j) => (
                        <span key={j} style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.5)", borderRadius: 6, padding: "2px 8px", fontSize: 11 }}>{p}</span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quantity */}
            <div style={{ marginBottom: 24 }}>
              <label style={{ display: "block", color: "rgba(255,255,255,0.5)", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.6px", marginBottom: 10 }}>Number of Tickets</label>
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <button onClick={() => setQuantity(Math.max(1, quantity - 1))} style={{ width: 40, height: 40, borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", color: "#fff", fontSize: 20, cursor: "pointer" }}>−</button>
                <span style={{ fontSize: 22, fontWeight: 800, color: "#fff", minWidth: 32, textAlign: "center" }}>{quantity}</span>
                <button onClick={() => setQuantity(Math.min(10, quantity + 1))} style={{ width: 40, height: 40, borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", color: "#fff", fontSize: 20, cursor: "pointer" }}>+</button>
                <span style={{ color: "rgba(255,255,255,0.3)", fontSize: 13 }}>max 10</span>
              </div>
            </div>

            {/* Summary */}
            <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 12, padding: "14px 16px", marginBottom: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ color: "rgba(255,255,255,0.5)", fontSize: 13 }}>{ticket.type} × {quantity}</span>
                <span style={{ color: "#fff", fontSize: 13 }}>{unitPrice === 0 ? "Free" : `${baseTotal} ETB`}</span>
              </div>
              {discountPct > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                  <span style={{ color: "#4ade80", fontSize: 13 }}>Discount ({discountPct}%)</span>
                  <span style={{ color: "#4ade80", fontSize: 13 }}>-{baseTotal - totalAmount} ETB</span>
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", paddingTop: 10, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                <span style={{ fontWeight: 700, color: "#fff" }}>Total</span>
                <span style={{ fontWeight: 800, fontSize: 18, color: "#a78bfa" }}>{totalAmount === 0 ? "Free" : `${totalAmount} ETB`}</span>
              </div>
            </div>

            {/* Discount code */}
            <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
              <input value={discountCode} onChange={e => setDiscountCode(e.target.value.toUpperCase())}
                placeholder="Discount code"
                style={{ flex: 1, padding: "10px 12px", borderRadius: 10, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 13, fontFamily: "inherit", outline: "none" }} />
              <button onClick={applyDiscount}
                style={{ padding: "10px 14px", borderRadius: 10, border: "none", background: "rgba(124,58,237,0.3)", color: "#a78bfa", fontWeight: 600, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>Apply</button>
            </div>
            {discountMsg && <p style={{ color: discountPct > 0 ? "#4ade80" : "#f87171", fontSize: 12, marginBottom: 12 }}>{discountMsg}</p>}

            <button onClick={() => setStep("payment")}
              style={{ width: "100%", padding: "14px", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#7c3aed,#db2777)", color: "#fff", fontWeight: 700, fontSize: 15, cursor: "pointer", fontFamily: "inherit" }}>
              Continue to Payment →
            </button>
          </div>
        )}

        {/* ── STEP: PAYMENT (reusable PaymentAdapter) ── */}
        {step === "payment" && (
          <div style={{ padding: "28px 32px", animation: "fadeIn 0.3s ease" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
              <button onClick={() => setStep("select")} style={{ background: "rgba(255,255,255,0.06)", border: "none", color: "#fff", width: 32, height: 32, borderRadius: "50%", cursor: "pointer", fontSize: 14 }}>←</button>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: "#fff" }}>Payment</h2>
            </div>
            {error && (
              <div style={{ padding: "10px 14px", borderRadius: 10, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", color: "#f87171", fontSize: 13, marginBottom: 16 }}>
                {error}
              </div>
            )}
            <PaymentAdapter
              amount={totalAmount}
              currency="ETB"
              onSuccess={handlePaymentSuccess}
              onCancel={() => setStep("select")}
            />
          </div>
        )}

        {/* ── STEP: PROCESSING ── */}
        {step === "processing" && (
          <div style={{ padding: "60px 32px", textAlign: "center", animation: "fadeIn 0.3s ease" }}>
            <div style={{ width: 56, height: 56, border: "3px solid rgba(124,58,237,0.3)", borderTopColor: "#7c3aed", borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto 24px" }} />
            <h3 style={{ fontSize: 18, fontWeight: 700, color: "#fff", marginBottom: 8 }}>Confirming Booking…</h3>
            <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 14 }}>Payment ref: <span style={{ color: "#a78bfa", fontFamily: "monospace" }}>{txRef}</span></p>
          </div>
        )}

        {/* ── STEP: CONFIRMED / E-TICKET ── */}
        {step === "confirmed" && registration && (
          <div style={{ padding: "28px 32px", animation: "fadeIn 0.3s ease" }}>
            <div style={{ textAlign: "center", marginBottom: 28 }}>
              <div style={{ width: 64, height: 64, borderRadius: "50%", background: "rgba(34,197,94,0.15)", border: "2px solid rgba(34,197,94,0.4)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, margin: "0 auto 16px" }}>✓</div>
              <h2 style={{ fontSize: 22, fontWeight: 800, color: "#fff", marginBottom: 6 }}>Booking Confirmed!</h2>
              <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 14 }}>Your e-ticket is ready. Show this QR at the venue.</p>
              {txRef && (
                <div style={{ marginTop: 10, background: "rgba(255,255,255,0.05)", borderRadius: 8, padding: "6px 14px", display: "inline-block" }}>
                  <span style={{ color: "rgba(255,255,255,0.4)", fontSize: 11 }}>Tx Ref: </span>
                  <span style={{ color: "#a78bfa", fontFamily: "monospace", fontSize: 12, fontWeight: 700 }}>{txRef}</span>
                </div>
              )}
            </div>

            {/* E-Ticket */}
            <div style={{ background: "linear-gradient(135deg,rgba(124,58,237,0.15),rgba(219,39,119,0.1))", border: "1px solid rgba(124,58,237,0.3)", borderRadius: 20, overflow: "hidden", marginBottom: 20 }}>
              <div style={{ background: "linear-gradient(135deg,#7c3aed,#db2777)", padding: "16px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.8px", color: "rgba(255,255,255,0.7)", marginBottom: 2 }}>E-Ticket</div>
                  <div style={{ fontWeight: 800, fontSize: 16, color: "#fff" }}>{registration.event.title}</div>
                </div>
                <div style={{ fontSize: 28 }}>🎟️</div>
              </div>

              <div style={{ padding: "20px", display: "grid", gridTemplateColumns: "1fr auto", gap: 20, alignItems: "center" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {[
                    ["Ticket Type", registration.ticketType],
                    ["Quantity",    `${registration.quantity} ticket${registration.quantity > 1 ? "s" : ""}`],
                    ["Total Paid",  registration.totalAmount === 0 ? "Free" : `${registration.totalAmount} ETB`],
                    ["Date",        new Date(registration.event.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })],
                    ["Venue",       registration.event.location],
                    ["Attendee",    registration.user.name],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <div style={{ color: "rgba(255,255,255,0.4)", fontSize: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 1 }}>{label}</div>
                      <div style={{ color: "#fff", fontSize: 13, fontWeight: 600 }}>{value}</div>
                    </div>
                  ))}
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
                  <div style={{ background: "#fff", padding: 10, borderRadius: 12 }}>
                    <QRCodeSVG value={`EVENTFLOW:${registration.ticketCode}`} size={110} level="H" includeMargin={false} />
                  </div>
                  <span style={{ color: "rgba(255,255,255,0.4)", fontSize: 10, fontFamily: "monospace", letterSpacing: "0.5px" }}>
                    {registration.ticketCode.slice(0, 8).toUpperCase()}
                  </span>
                </div>
              </div>

              <div style={{ borderTop: "2px dashed rgba(255,255,255,0.1)", margin: "0 20px" }} />
              <div style={{ padding: "12px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "rgba(255,255,255,0.35)", fontSize: 11 }}>Ticket ID: {registration.ticketCode.slice(0, 12).toUpperCase()}</span>
                <span style={{ background: "rgba(34,197,94,0.2)", color: "#4ade80", borderRadius: 6, padding: "3px 10px", fontSize: 11, fontWeight: 700 }}>✓ CONFIRMED</span>
              </div>
            </div>

            <button onClick={onClose}
              style={{ width: "100%", padding: "13px", borderRadius: 12, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", color: "#fff", fontWeight: 600, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
