// SMS providers: AfroMessage (default when AFROMESSAGE_TOKEN is set) and Africa's Talking (AT_API_KEY).
// SMS_PROVIDER forces one of them. AfroMessage also uses AFROMESSAGE_IDENTIFIER and AFROMESSAGE_SENDER.
import AfricasTalking from "africastalking";

export type SmsProviderName = "afromessage" | "africastalking" | "none";
export type SmsResult = { ok: boolean; provider: SmsProviderName; to?: string; id?: string; error?: string };

/**
 * Normalise an Ethiopian mobile number to E.164. Accepts 09xxxxxxxx, 9xxxxxxxx, 07xxxxxxxx, 7xxxxxxxx,
 * +2519..., 2519..., 00251..., with spaces/dashes/parentheses. Returns null if invalid.
 */
export function normalizeEthiopianPhone(input: unknown): string | null {
  if (typeof input !== "string" && typeof input !== "number") return null;
  let s = String(input).trim().replace(/[\s\-().]/g, "");
  if (!/^\+?\d+$/.test(s)) return null;
  if (s.startsWith("+")) s = s.slice(1);
  else if (s.startsWith("00")) s = s.slice(2);
  if (s.startsWith("251")) s = s.slice(3);
  else if (s.startsWith("0")) s = s.slice(1);
  return /^[97]\d{8}$/.test(s) ? `+251${s}` : null;
}

export function getSmsProviderName(): SmsProviderName {
  const forced = (process.env.SMS_PROVIDER || "").toLowerCase();
  if (forced === "afromessage") return process.env.AFROMESSAGE_TOKEN ? "afromessage" : "none";
  if (forced === "africastalking") return process.env.AT_API_KEY ? "africastalking" : "none";
  if (process.env.AFROMESSAGE_TOKEN) return "afromessage";
  if (process.env.AT_API_KEY) return "africastalking";
  return "none";
}
export const isSmsConfigured = () => getSmsProviderName() !== "none";

const AFRO_URL = process.env.AFROMESSAGE_URL || "https://api.afromessage.com/api/send";

/** AfroMessage: POST /api/send, Bearer token, JSON body; HTTP 200 can still carry acknowledge="error". */
export async function sendViaAfroMessage(to: string, message: string): Promise<SmsResult> {
  const body: Record<string, string> = { to, message };
  if (process.env.AFROMESSAGE_IDENTIFIER) body.from = process.env.AFROMESSAGE_IDENTIFIER;
  if (process.env.AFROMESSAGE_SENDER) body.sender = process.env.AFROMESSAGE_SENDER;
  try {
    const res = await fetch(AFRO_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.AFROMESSAGE_TOKEN}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    let json: any = null;
    try { json = JSON.parse(text); } catch { /* non-JSON */ }
    const ack = String(json?.acknowledge ?? "").toLowerCase();
    if (res.ok && ack === "success") {
      return { ok: true, provider: "afromessage", to, id: json?.response?.message_id ? String(json.response.message_id) : undefined };
    }
    const detail = json?.response?.errors ?? json?.errors ?? json?.response ?? json?.message;
    const msg = detail ? (typeof detail === "string" ? detail : JSON.stringify(detail)) : text.slice(0, 200);
    return { ok: false, provider: "afromessage", to, error: `AfroMessage ${res.status}: ${msg || "no response"}`.slice(0, 300) };
  } catch (e: any) {
    return { ok: false, provider: "afromessage", to, error: `AfroMessage request failed: ${e?.message || e}` };
  }
}

async function sendViaAfricasTalking(to: string, message: string): Promise<SmsResult> {
  try {
    const client = AfricasTalking({ apiKey: process.env.AT_API_KEY || "", username: process.env.AT_USERNAME || "sandbox" });
    const senderId = process.env.AT_SENDER_ID || undefined;
    const response: any = await client.SMS.send({ to: [to], message, ...(senderId ? { from: senderId } : {}) });
    const r = response?.SMSMessageData?.Recipients?.[0];
    if (r && /success/i.test(String(r.status))) return { ok: true, provider: "africastalking", to, id: r.messageId };
    return { ok: false, provider: "africastalking", to, error: `Africa's Talking: ${r?.status || response?.SMSMessageData?.Message || "no recipient status"}` };
  } catch (e: any) {
    return { ok: false, provider: "africastalking", to, error: `Africa's Talking request failed: ${e?.message || e}` };
  }
}

/** Send one SMS. Never throws; the phone is normalised to +251 first. */
export async function sendSMS(rawTo: string, body: string): Promise<SmsResult> {
  const provider = getSmsProviderName();
  if (provider === "none") return { ok: false, provider, error: "SMS is not configured (set AFROMESSAGE_TOKEN or AT_API_KEY)" };
  const to = normalizeEthiopianPhone(rawTo);
  if (!to) return { ok: false, provider, error: "Invalid Ethiopian phone number" };
  const r = provider === "afromessage" ? await sendViaAfroMessage(to, body) : await sendViaAfricasTalking(to, body);
  if (r.ok) console.log(`[SMS] sent via ${r.provider} to ***${to.slice(-4)}`);
  else console.error(`[SMS] failed via ${r.provider}: ${r.error}`);
  return r;
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "." : s);

/** Short ticket SMS (GSM-7, no emoji). */
export function ticketSmsText(p: { eventTitle: string; quantity: number; tierName: string; ticketCode: string; link?: string }) {
  const base = `MELA: Your ticket for ${clip(p.eventTitle, 40)} (${p.quantity}x ${clip(p.tierName, 16)}) is confirmed. Ticket ID ${p.ticketCode}. Show the QR at the gate.`;
  return p.link ? `${base} View: ${p.link}` : base;
}
