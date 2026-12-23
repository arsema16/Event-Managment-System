import type { NotifyPayload, NotifyResult, NotificationRow } from "./notify";
import type { EmailProvider, EmailResult } from "./email";
import type { SmsProviderName, SmsResult } from "./sms";

// HTTP client for the separately deployed notifications service (see src/notificationsService.ts).
const TIMEOUT_MS = 10_000;
const STATUS_TTL_MS = 30_000;

export const remoteUrl = () => (process.env.NOTIFICATIONS_URL || "").replace(/\/+$/, "");

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${remoteUrl()}/internal/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-internal-key": process.env.INTERNAL_API_KEY || "" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`notifications service answered ${res.status}`);
  return (await res.json()) as T;
}

const reason = (e: any) => e?.message || String(e);

export interface RemoteStatus {
  email: { configured: boolean; provider: EmailProvider };
  sms: { configured: boolean; provider: SmsProviderName };
}

let status: RemoteStatus = { email: { configured: false, provider: "none" }, sms: { configured: false, provider: "none" } };
let statusAt = 0;
let refreshing: Promise<void> | null = null;

/** Fetches /health from the service and caches it. Never throws. */
export function refreshStatus(): Promise<void> {
  if (!refreshing) {
    refreshing = fetch(`${remoteUrl()}/health`, { signal: AbortSignal.timeout(TIMEOUT_MS) })
      .then(async (res) => {
        if (!res.ok) throw new Error(`status ${res.status}`);
        const body: any = await res.json();
        status = { email: body.email, sms: body.sms };
        statusAt = Date.now();
      })
      .catch((e) => console.error(`[NOTIFY] cannot reach notifications service: ${reason(e)}`))
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

/** Synchronous view of the cached status; starts a background refresh when it is stale. */
export function cachedStatus(): RemoteStatus {
  if (Date.now() - statusAt > STATUS_TTL_MS) void refreshStatus();
  return status;
}

export async function remoteNotifyUser(userId: string, p: Omit<NotifyPayload, "email"> & { email?: { subject: string; html: string } }): Promise<NotifyResult> {
  try { return await post<NotifyResult>("notify", { userId, ...p }); }
  catch (e) { console.error(`[NOTIFY] notifyUser failed: ${reason(e)}`); return { inApp: false }; }
}

export async function remoteNotifyMany(rows: NotificationRow[]): Promise<void> {
  try { await post("notify-many", { rows }); }
  catch (e) { console.error(`[NOTIFY] notifyMany failed: ${reason(e)}`); }
}

export async function remoteTicketIssued(registrationId: string): Promise<void> {
  try { await post("ticket-issued", { registrationId }); }
  catch (e) { console.error(`[NOTIFY] notifyTicketIssued failed: ${reason(e)}`); }
}

export async function remoteSendEmail(to: string, subject: string, html: string): Promise<EmailResult> {
  try { return await post<EmailResult>("email", { to, subject, html }); }
  catch (e) { return { ok: false, provider: cachedStatus().email.provider, error: `Notifications service unavailable: ${reason(e)}` }; }
}

export async function remoteSendSms(to: string, body: string): Promise<SmsResult> {
  try { return await post<SmsResult>("sms", { to, body }); }
  catch (e) { return { ok: false, provider: cachedStatus().sms.provider, error: `Notifications service unavailable: ${reason(e)}` }; }
}
