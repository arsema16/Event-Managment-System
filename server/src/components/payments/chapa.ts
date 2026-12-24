// Chapa (https://chapa.co) client. Test keys (CHASECK_TEST-...) never move real money.
import crypto from "crypto";
import { GatewayError, InitializeInput, PaymentGateway, PaymentState, PaymentVerification } from "./gateway";

const CHAPA_BASE = (process.env.CHAPA_BASE_URL || "https://api.chapa.global/v2").replace(/\/+$/, "");
const TIMEOUT_MS = 15000;

export class ChapaError extends GatewayError {}

export const NOT_CONFIGURED_MESSAGE = "Payments are not configured yet (CHAPA_SECRET_KEY missing)";
export const chapaSecret = () => (process.env.CHAPA_SECRET_KEY || "").trim();
export const isChapaConfigured = () => chapaSecret().length > 0;
export const webhookSecret = () => (process.env.CHAPA_WEBHOOK_SECRET || "").trim() || chapaSecret();
export const appUrl = () => (process.env.APP_URL || process.env.FRONTEND_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");
export const apiPublicUrl = () => (process.env.API_PUBLIC_URL || "http://127.0.0.1:5000").replace(/\/+$/, "");

/** Flatten Chapa's error body (message may be a string or a {field:[errors]} object). */
export const describeChapaError = (body: any, httpStatus?: number): string => {
  const m = body?.message;
  let text = "";
  if (typeof m === "string") text = m;
  else if (m && typeof m === "object") text = Object.entries(m).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : String(v)}`).join("; ");
  return text || (httpStatus ? `Chapa responded with HTTP ${httpStatus}` : "Unknown Chapa error");
};

async function chapaFetch(path: string, init: RequestInit = {}): Promise<{ status: number; body: any }> {
  const key = chapaSecret();
  if (!key) throw new ChapaError(NOT_CONFIGURED_MESSAGE, 503);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${CHAPA_BASE}${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init.headers || {}) },
    });
    const text = await res.text();
    let body: any = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = { message: text.slice(0, 200) }; }
    return { status: res.status, body };
  } catch (e: any) {
    if (e instanceof ChapaError) throw e;
    if (e?.name === "AbortError") throw new ChapaError("Chapa did not respond in time. Please try again.");
    throw new ChapaError("Could not reach Chapa. Please try again in a moment.");
  } finally {
    clearTimeout(timer);
  }
}

/** Chapa: title max 16 chars; description only letters, numbers, hyphens, underscores, spaces, dots. */
export const cleanTitle = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 16) || "MELA Tickets";
export const cleanDescription = (s: string) => s.replace(/[^A-Za-z0-9_\-. ]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "Event tickets";
/** Chapa accepts only 09xxxxxxxx / 07xxxxxxxx; convert +2519... forms, drop anything else. */
export const cleanPhone = (p?: string | null): string | undefined => {
  if (!p) return undefined;
  let d = String(p).replace(/[^\d]/g, "");
  if (d.startsWith("251") && d.length === 12) d = "0" + d.slice(3);
  return /^0[79]\d{8}$/.test(d) ? d : undefined;
};

/** Chapa API v2 (hosted checkout). Amounts are integer minor units (cents): 100 ETB = 10000. */
export async function initializeTransaction(i: InitializeInput): Promise<{ checkoutUrl: string }> {
  const customer: Record<string, unknown> = {
    email: i.email,
    first_name: i.firstName || "Guest",
    last_name: i.lastName || "Attendee",
  };
  const phone = cleanPhone(i.phone);
  if (phone) customer.phone_number = "251" + phone.slice(1); // v2 examples use 2519XXXXXXXX
  const payload: Record<string, unknown> = {
    amount: Math.round(i.amount * 100),
    currency: "ETB",
    merchant_reference: i.txRef, // unique, max 20 chars (TXN-000000)
    customer,
    // v2 rejects non-HTTPS URLs, so on plain-http local dev the buyer stays on Chapa's receipt page; set APP_URL to an https URL to get the redirect back.
    ...(/^https:\/\//i.test(i.returnUrl) ? { return_url: i.returnUrl } : {}),
    customization: { title: cleanTitle(i.title), description: cleanDescription(i.description) },
  };
  const { status, body } = await chapaFetch("/payments/hosted", {
    method: "POST",
    headers: { "Idempotency-Key": `mela-${i.txRef}` },
    body: JSON.stringify(payload),
  });
  const url = body?.data?.checkout_url;
  if (status >= 200 && status < 300 && body?.status === "success" && typeof url === "string" && url) return { checkoutUrl: url };
  throw new ChapaError(`Chapa could not start the payment: ${describeChapaError(body, status)}`, status === 401 ? 503 : 502);
}


/** Chapa reports "success" | "failed" | "cancelled" | "pending" (+ "refunded"/"reversed" in some cases). */
export const mapChapaStatus = (s: unknown): PaymentState => {
  const v = String(s || "").toLowerCase();
  if (v === "success") return "success";
  if (["failed", "cancelled", "canceled", "failed/cancelled", "expired", "reversed"].includes(v)) return "failed";
  return "pending";
};

/** Map Chapa's payment method string to the labels used by the admin Transactions filter. */
export const mapChapaMethod = (m: unknown): "Telebirr" | "CBE Birr" | "Card" | "Other" | null => {
  const v = String(m ?? "").toLowerCase().replace(/[^a-z]/g, "");
  if (!v) return null;
  if (v.includes("telebirr")) return "Telebirr";
  if (v.includes("cbe")) return "CBE Birr";
  if (v.includes("card") || v.includes("visa") || v.includes("master")) return "Card";
  return "Other";
};

export async function verifyTransaction(txRef: string): Promise<PaymentVerification> {
  const { status, body } = await chapaFetch(`/payments/${encodeURIComponent(txRef)}/verify`); // accepts our merchant_reference
  if (status === 404) return { state: "pending", method: null }; // not started on Chapa's side yet
  if (status < 200 || status >= 300) throw new ChapaError(`Chapa could not verify the payment: ${describeChapaError(body, status)}`, status === 401 ? 503 : 502);
  const d = body?.data ?? {};
  // A merchant_reference mismatch means we were handed someone else's payment - never trust it.
  const echoed = d.merchant_reference ?? d.merchant_referece ?? d.tx_ref;
  if (echoed && String(echoed) !== txRef) throw new ChapaError("Chapa returned a different transaction reference");
  return { state: mapChapaStatus(d.status ?? (body?.status === "success" ? "pending" : body?.status)), method: mapChapaMethod(d.method ?? d.payment_method) };
}

const hmac = (secret: string, data: string | Buffer) => crypto.createHmac("sha256", secret).update(data).digest("hex");
const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a.toLowerCase()), y = Buffer.from(b.toLowerCase());
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

/**
 * Chapa signs webhooks with HMAC-SHA256 using the webhook secret. `x-chapa-signature` is the HMAC of the raw
 * payload; `Chapa-Signature` is the HMAC of the secret itself. Either valid header is accepted.
 */
export function verifyWebhookSignature(rawBody: string | Buffer, headers: Record<string, unknown>): boolean {
  const secret = webhookSecret();
  if (!secret) return false;
  const h1 = headers["x-chapa-signature"], h2 = headers["chapa-signature"];
  const sig1 = typeof h1 === "string" ? h1 : "", sig2 = typeof h2 === "string" ? h2 : "";
  if (!sig1 && !sig2) return false;
  return (!!sig1 && safeEqual(sig1, hmac(secret, rawBody))) || (!!sig2 && (safeEqual(sig2, hmac(secret, rawBody)) || safeEqual(sig2, hmac(secret, secret))));
}

export const chapaGateway: PaymentGateway = {
  name: "Chapa",
  notConfiguredMessage: NOT_CONFIGURED_MESSAGE,
  isConfigured: isChapaConfigured,
  initialize: initializeTransaction,
  verify: verifyTransaction,
};
