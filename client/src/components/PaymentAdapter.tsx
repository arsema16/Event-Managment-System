/**
 * PaymentAdapter — reusable sandbox payment component.
 *
 * Supports three sandbox providers: Card, Mobile Money, Bank Transfer.
 * Never processes real money — all transactions are simulated with a
 * fake transaction reference number returned via onSuccess.
 *
 * Usage:
 *   <PaymentAdapter
 *     amount={500}
 *     currency="ETB"
 *     onSuccess={(txRef) => console.log("paid", txRef)}
 *     onCancel={() => {}}
 *   />
 */

import { useState } from "react";

export type PaymentResult = {
  txRef: string;        // e.g. "TXN-20261219-A3F7"
  method: string;       // "card" | "mobile_money" | "bank"
  amount: number;
  currency: string;
};

type Props = {
  amount: number;
  currency?: string;
  onSuccess: (result: PaymentResult) => void;
  onCancel: () => void;
};

const METHODS = [
  { id: "card",         label: "Credit / Debit Card",  icon: "💳" },
  { id: "mobile_money", label: "Mobile Money",          icon: "📱" },
  { id: "bank",         label: "Bank Transfer",         icon: "🏦" },
];

const inputSt: React.CSSProperties = {
  width: "100%", padding: "11px 14px", borderRadius: 10,
  background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.12)",
  color: "#fff", fontSize: 14, fontFamily: "inherit", boxSizing: "border-box",
  outline: "none",
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ display: "block", color: "rgba(255,255,255,0.45)", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.6px", marginBottom: 7 }}>
        {label}
      </label>
      {children}
    </div>
  );
}

function generateTxRef(method: string): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const prefix = method === "card" ? "CARD" : method === "mobile_money" ? "MPAY" : "BANK";
  return `EF-${prefix}-${date}-${rand}`;
}

type Step = "form" | "processing" | "done";

export default function PaymentAdapter({ amount, currency = "ETB", onSuccess, onCancel }: Props) {
  const [method, setMethod]       = useState("card");
  const [step, setStep]           = useState<Step>("form");
  const [error, setError]         = useState("");
  const [txRef, setTxRef]         = useState("");

  // Card fields
  const [cardNumber, setCardNumber]   = useState("");
  const [cardName, setCardName]       = useState("");
  const [cardExpiry, setCardExpiry]   = useState("");
  const [cardCvv, setCardCvv]         = useState("");
  // Mobile
  const [mobile, setMobile]           = useState("");

  const validate = (): string | null => {
    if (method === "card") {
      if (cardNumber.replace(/\s/g, "").length < 16) return "Enter a valid 16-digit card number";
      if (!cardName.trim()) return "Cardholder name required";
      if (!/^\d{2}\/\d{2}$/.test(cardExpiry)) return "Expiry must be MM/YY";
      if (cardCvv.length < 3) return "CVV must be 3–4 digits";
    }
    if (method === "mobile_money") {
      if (mobile.replace(/\s/g, "").length < 10) return "Enter a valid mobile number";
    }
    return null;
  };

  const handlePay = async () => {
    const err = validate();
    if (err) { setError(err); return; }
    setError("");
    setStep("processing");

    // Simulate sandbox processing delay (1.5 s)
    await new Promise(r => setTimeout(r, 1500));

    const ref = generateTxRef(method);
    setTxRef(ref);
    setStep("done");
    onSuccess({ txRef: ref, method, amount, currency });
  };

  if (step === "processing") {
    return (
      <div style={{ padding: "48px 0", textAlign: "center" }}>
        <div style={{ width: 48, height: 48, border: "3px solid rgba(124,58,237,0.3)", borderTopColor: "#7c3aed", borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto 20px" }} />
        <p style={{ color: "#a78bfa", fontWeight: 600, fontSize: 15 }}>Processing payment…</p>
        <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 13, marginTop: 6 }}>Sandbox — no real money charged</p>
      </div>
    );
  }

  if (step === "done") {
    return (
      <div style={{ padding: "32px 0", textAlign: "center" }}>
        <div style={{ width: 60, height: 60, borderRadius: "50%", background: "rgba(74,222,128,0.15)", border: "2px solid rgba(74,222,128,0.4)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, margin: "0 auto 16px" }}>✓</div>
        <p style={{ fontWeight: 800, fontSize: 17, color: "#fff", marginBottom: 6 }}>Payment Approved</p>
        <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 13, marginBottom: 16 }}>Sandbox transaction completed</p>
        <div style={{ background: "rgba(255,255,255,0.05)", borderRadius: 10, padding: "10px 16px", display: "inline-block" }}>
          <span style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, display: "block", marginBottom: 2 }}>Transaction Reference</span>
          <span style={{ color: "#a78bfa", fontFamily: "monospace", fontWeight: 700, fontSize: 14, letterSpacing: 1 }}>{txRef}</span>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Amount summary */}
      <div style={{ background: "rgba(124,58,237,0.1)", border: "1px solid rgba(124,58,237,0.25)", borderRadius: 12, padding: "12px 16px", marginBottom: 20, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ color: "rgba(255,255,255,0.5)", fontSize: 13 }}>Amount due</span>
        <span style={{ fontWeight: 800, fontSize: 18, color: "#a78bfa" }}>{amount.toLocaleString()} {currency}</span>
      </div>

      {/* Method selector */}
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        {METHODS.map(m => (
          <button key={m.id} onClick={() => setMethod(m.id)}
            style={{ flex: 1, padding: "10px 6px", borderRadius: 10, border: `1px solid ${method === m.id ? "rgba(124,58,237,0.6)" : "rgba(255,255,255,0.08)"}`, background: method === m.id ? "rgba(124,58,237,0.15)" : "rgba(255,255,255,0.03)", color: method === m.id ? "#a78bfa" : "rgba(255,255,255,0.45)", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", transition: "all 0.2s", textAlign: "center" }}>
            <div style={{ fontSize: 18, marginBottom: 3 }}>{m.icon}</div>
            {m.label}
          </button>
        ))}
      </div>

      {/* Card fields */}
      {method === "card" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 20 }}>
          <Field label="Card Number">
            <input style={inputSt} value={cardNumber}
              onChange={e => setCardNumber(e.target.value.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim())}
              placeholder="1234 5678 9012 3456" maxLength={19} />
          </Field>
          <Field label="Cardholder Name">
            <input style={inputSt} value={cardName} onChange={e => setCardName(e.target.value)} placeholder="Full name on card" />
          </Field>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Field label="Expiry (MM/YY)">
              <input style={inputSt} value={cardExpiry}
                onChange={e => {
                  let v = e.target.value.replace(/\D/g, "").slice(0, 4);
                  if (v.length > 2) v = v.slice(0, 2) + "/" + v.slice(2);
                  setCardExpiry(v);
                }} placeholder="MM/YY" maxLength={5} />
            </Field>
            <Field label="CVV">
              <input style={inputSt} type="password" value={cardCvv}
                onChange={e => setCardCvv(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="•••" maxLength={4} />
            </Field>
          </div>
          <p style={{ color: "rgba(255,255,255,0.25)", fontSize: 11, marginTop: -4 }}>
            🔒 Sandbox mode — use any test numbers (e.g. 4111 1111 1111 1111)
          </p>
        </div>
      )}

      {/* Mobile money */}
      {method === "mobile_money" && (
        <div style={{ marginBottom: 20 }}>
          <Field label="Mobile Number">
            <input style={inputSt} value={mobile} onChange={e => setMobile(e.target.value)} placeholder="+251 9XX XXX XXXX" />
          </Field>
          <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 12, marginTop: 8 }}>
            Sandbox: a mock payment prompt will be simulated.
          </p>
        </div>
      )}

      {/* Bank transfer */}
      {method === "bank" && (
        <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 12, padding: "16px", marginBottom: 20 }}>
          <p style={{ color: "rgba(255,255,255,0.6)", fontSize: 13, lineHeight: 1.8 }}>
            Bank: <strong style={{ color: "#fff" }}>Commercial Bank of Ethiopia (CBE)</strong><br />
            Account: <strong style={{ color: "#fff" }}>1000-123456789</strong><br />
            Name: <strong style={{ color: "#fff" }}>EventFlow Ltd.</strong><br />
            Reference: <strong style={{ color: "#a78bfa" }}>EF-BANK-SANDBOX</strong>
          </p>
          <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 11, marginTop: 8 }}>Sandbox: click Pay to simulate approval.</p>
        </div>
      )}

      {error && (
        <div style={{ padding: "10px 14px", borderRadius: 10, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", color: "#f87171", fontSize: 13, marginBottom: 16 }}>
          {error}
        </div>
      )}

      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={onCancel}
          style={{ flex: "0 0 auto", padding: "13px 20px", borderRadius: 12, border: "1px solid rgba(255,255,255,0.1)", background: "transparent", color: "rgba(255,255,255,0.4)", fontWeight: 600, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>
          Cancel
        </button>
        <button onClick={handlePay}
          style={{ flex: 1, padding: "13px", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#7c3aed,#db2777)", color: "#fff", fontWeight: 700, fontSize: 15, cursor: "pointer", fontFamily: "inherit", boxShadow: "0 4px 20px rgba(124,58,237,0.4)" }}>
          {amount === 0 ? "Confirm Free Booking →" : `Pay ${amount.toLocaleString()} ${currency} →`}
        </button>
      </div>
    </div>
  );
}
