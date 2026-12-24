// E-mail provider (Resend, Gmail or generic SMTP through nodemailer) and the MELA e-mail templates.
// Env: RESEND_API_KEY (preferred) or EMAIL_USER + EMAIL_PASS (Gmail) or SMTP_HOST/PORT/SECURE/USER/PASS, optional EMAIL_FROM.
import nodemailer from "nodemailer";
import { Resend } from "resend";
import { ticketQrPng } from "../../shared/qr";

export type EmailProvider = "resend" | "smtp" | "gmail" | "none";
export type EmailResult = { ok: boolean; provider: EmailProvider; id?: string; error?: string };
export type EmailAttachment = { filename: string; content: Buffer; cid?: string; contentType?: string };

export const appUrl = () => (process.env.APP_URL || process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/+$/, "");

export function getEmailProvider(): EmailProvider {
  if (process.env.RESEND_API_KEY) return "resend";
  if (process.env.SMTP_HOST) return "smtp";
  if (process.env.EMAIL_USER && process.env.EMAIL_PASS) return "gmail";
  return "none";
}
export const isEmailConfigured = () => getEmailProvider() !== "none";

let cached: { key: string; t: nodemailer.Transporter } | null = null;
function getTransporter(): nodemailer.Transporter | null {
  const p = getEmailProvider();
  if (p === "none") return null;
  const key = [p, process.env.SMTP_HOST, process.env.SMTP_PORT, process.env.SMTP_USER, process.env.EMAIL_USER].join("|");
  if (cached?.key === key) return cached.t;
  const t = p === "smtp"
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: String(process.env.SMTP_SECURE || "").toLowerCase() === "true",
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      })
    : nodemailer.createTransport({ service: "gmail", auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS } });
  cached = { key, t };
  return t;
}

const fromAddress = () => process.env.EMAIL_FROM || `MELA <${process.env.SMTP_USER || process.env.EMAIL_USER}>`;

/** Verify the SMTP login without sending anything. */
export async function verifyEmailConfig(): Promise<EmailResult> {
  const provider = getEmailProvider();
  const t = getTransporter();
  if (!t) return { ok: false, provider, error: "E-mail is not configured (set EMAIL_USER and EMAIL_PASS, or SMTP_HOST)" };
  try { await t.verify(); return { ok: true, provider }; }
  catch (e: any) { return { ok: false, provider, error: e?.message || String(e) }; }
}

/** Send one e-mail. Never throws; returns a typed result. */
export async function sendEmail(to: string, subject: string, html: string, attachments?: EmailAttachment[]): Promise<EmailResult> {
  const provider = getEmailProvider();

  // Resend
  if (provider === "resend") {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY);
      const from = process.env.EMAIL_FROM || "MELA <onboarding@resend.dev>";
      const payload: any = { from, to, subject, html };
      if (attachments?.length) {
        payload.attachments = attachments.map((a) => ({ filename: a.filename, content: a.content, content_type: a.contentType }));
      }
      const { data, error } = await resend.emails.send(payload);
      if (error) {
        console.error(`[EMAIL] Resend failed: "${subject}" - ${error.message}`);
        return { ok: false, provider, error: error.message };
      }
      console.log(`[EMAIL] sent via resend: "${subject}"`);
      return { ok: true, provider, id: data?.id };
    } catch (e: any) {
      const error = e?.message || String(e);
      console.error(`[EMAIL] Resend error: "${subject}" - ${error}`);
      return { ok: false, provider, error };
    }
  }
  const t = getTransporter();
  if (!t) {
    console.warn(`[EMAIL] not configured - skipped "${subject}"`);
    return { ok: false, provider, error: "E-mail is not configured (set EMAIL_USER and EMAIL_PASS, or SMTP_HOST)" };
  }
  if (!to || !/^\S+@\S+\.\S+$/.test(to)) return { ok: false, provider, error: "Invalid recipient e-mail address" };
  try {
    const info = await t.sendMail({ from: fromAddress(), to, subject, html, text: htmlToText(html), attachments });
    console.log(`[EMAIL] sent via ${provider}: "${subject}"`);
    return { ok: true, provider, id: info?.messageId };
  } catch (e: any) {
    const error = e?.message || String(e);
    console.error(`[EMAIL] failed via ${provider}: "${subject}" - ${error}`);
    return { ok: false, provider, error };
  }
}

const htmlToText = (html: string) =>
  html.replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<br\s*\/?>|<\/p>|<\/tr>|<\/h\d>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\n{3,}/g, "\n\n").trim();

export const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const formatEtb = (n: number) => `ETB ${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

/** Addis Ababa local time (EAT, UTC+3). */
export const formatEat = (d: Date | string) =>
  new Date(d).toLocaleString("en-GB", { timeZone: "Africa/Addis_Ababa", weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true }) + " EAT";

const BRAND = "#4F46E5";
const btn = (href: string, label: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 0"><tr><td style="background:${BRAND};border-radius:10px"><a href="${esc(href)}" style="display:inline-block;padding:13px 26px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none">${esc(label)}</a></td></tr></table>`;
const p = (s: string) => `<p style="margin:0 0 14px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#374151">${s}</p>`;
const h = (s: string) => `<h1 style="margin:0 0 16px;font-family:Arial,Helvetica,sans-serif;font-size:22px;line-height:1.3;color:#111827">${s}</h1>`;
const row = (k: string, v: string) =>
  `<tr><td style="padding:8px 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#6b7280;width:38%;vertical-align:top">${k}</td><td style="padding:8px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#111827;font-weight:600;vertical-align:top">${v}</td></tr>`;
const table = (rows: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #e5e7eb;border-bottom:1px solid #e5e7eb;margin:8px 0 8px">${rows}</table>`;

export function layout(inner: string, preheader = "") {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MELA</title></head>
<body style="margin:0;padding:0;background:#f3f4f6">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f3f4f6"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e5e7eb">
<tr><td style="background:${BRAND};padding:20px 28px;font-family:Arial,Helvetica,sans-serif;font-size:22px;font-weight:800;letter-spacing:3px;color:#ffffff">MELA</td></tr>
<tr><td style="padding:28px">${inner}</td></tr>
<tr><td style="padding:16px 28px;background:#f9fafb;border-top:1px solid #e5e7eb;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#9ca3af">MELA - Event tickets across Ethiopia. All prices in ETB; times shown in Addis Ababa local time (Africa/Addis_Ababa, EAT).<br>Questions? Reply to this e-mail or visit <a href="${esc(appUrl())}/contact" style="color:${BRAND}">${esc(appUrl())}</a></td></tr>
</table></td></tr></table></body></html>`;
}

export interface TicketEmailData {
  name: string; eventTitle: string; eventDate: Date | string; venue: string; city?: string;
  tierName: string; quantity: number; totalAmount: number; ticketCode: string;
}

export function ticketEmailHtml(d: TicketEmailData) {
  const link = `${appUrl()}/tickets/${encodeURIComponent(d.ticketCode)}`;
  return layout(
    h("Your ticket is confirmed") +
    p(`Hi ${esc(d.name)}, you're going to <strong>${esc(d.eventTitle)}</strong>. Show the QR code below at the gate.`) +
    table(
      row("Event", esc(d.eventTitle)) + row("Date and time", esc(formatEat(d.eventDate))) +
      row("Venue", esc([d.venue, d.city].filter(Boolean).join(", "))) + row("Ticket", `${esc(d.tierName)} &times; ${d.quantity}`) +
      row("Total paid", esc(formatEtb(d.totalAmount))) + row("Ticket ID", `<span style="font-family:Courier New,monospace;color:${BRAND}">${esc(d.ticketCode)}</span>`)) +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="padding:20px 0 4px"><img src="cid:ticket-qr" width="200" height="200" alt="Ticket QR code ${esc(d.ticketCode)}" style="display:block;border:1px solid #e5e7eb;border-radius:8px"></td></tr></table>` +
    btn(link, "View ticket"),
    `Your MELA ticket for ${d.eventTitle}`);
}

export async function sendTicketEmail(to: string, d: TicketEmailData): Promise<EmailResult> {
  const png = await ticketQrPng(d.ticketCode);
  return sendEmail(to, `Your MELA ticket: ${d.eventTitle}`, ticketEmailHtml(d),
    [{ filename: "ticket-qr.png", content: png, cid: "ticket-qr", contentType: "image/png" }]);
}

export const verifyEmailTemplate = (name: string, link: string) =>
  layout(h("Confirm your e-mail") + p(`Hi ${esc(name)}, confirm your e-mail address to finish setting up your MELA account.`) + btn(link, "Verify e-mail") +
    p(`<span style="font-size:12px;color:#6b7280">If the button does not work, paste this link in your browser:<br>${esc(link)}</span>`).replace("margin:0 0 14px", "margin:18px 0 0"), "Confirm your MELA e-mail");

export const otpTemplate = (name: string, code: string) =>
  layout(h("Your verification code") + p(`Hi ${esc(name)}, use this code to verify your e-mail. It expires in 10 minutes.`) +
    `<p style="margin:8px 0;font-family:Courier New,monospace;font-size:32px;letter-spacing:8px;font-weight:700;color:${BRAND}">${esc(code)}</p>`, "Your MELA verification code");

export const passwordResetTemplate = (link: string) =>
  layout(h("Reset your password") + p("We received a request to reset your MELA password. This link is valid for 1 hour.") + btn(link, "Choose a new password") +
    p("If you did not request this you can safely ignore this e-mail.").replace("margin:0 0 14px", "margin:18px 0 0"), "Reset your MELA password");

export const kycVerifiedTemplate = (name: string) =>
  layout(h("Your organizer account is verified") + p(`Hi ${esc(name)}, your identity and business documents have been verified. You can now publish events and receive payouts in ETB.`) + btn(`${appUrl()}/organizer`, "Open organizer studio"), "KYC verified");

export const eventModerationTemplate = (name: string, eventTitle: string, status: "approved" | "changes_requested" | "suspended", note?: string) => {
  const t = { approved: ["Your event is approved", "is now live and open for ticket sales."], changes_requested: ["Changes requested for your event", "needs a few changes before it can go live."], suspended: ["Your event has been suspended", "has been suspended and is not visible to attendees."] }[status];
  return layout(h(t[0]) + p(`Hi ${esc(name)}, <strong>${esc(eventTitle)}</strong> ${t[1]}`) + (note ? p(`<strong>Note from the MELA team:</strong><br>${esc(note)}`) : "") + btn(`${appUrl()}/organizer/events`, "Manage events"), t[0]);
};

export const eventPromoTemplate = (eventTitle: string, eventDate: string, location: string, discountCode?: string, eventId?: string) =>
  layout(h("You're invited") + p(`<strong>${esc(eventTitle)}</strong>`) + table(row("Date", esc(eventDate)) + row("Venue", esc(location))) +
    (discountCode ? p(`Use promo code <strong style="color:${BRAND};letter-spacing:2px">${esc(discountCode)}</strong> at checkout.`) : "") +
    btn(eventId ? `${appUrl()}/events/${eventId}` : appUrl(), "View event"), `${eventTitle} on MELA`);

/** Generic message (admin notices, broadcasts, contact acknowledgement). */
export const messageTemplate = (title: string, name: string | null | undefined, message: string, cta?: { href: string; label: string }) =>
  layout(h(esc(title)) + (name ? p(`Hi ${esc(name)},`) : "") + p(esc(message).replace(/\n/g, "<br>")) + (cta ? btn(cta.href, cta.label) : ""), title);

export const contactNoticeTemplate = (name: string, email: string, topic: string, message: string) =>
  layout(h("New contact message") + table(row("From", `${esc(name)} &lt;${esc(email)}&gt;`) + row("Topic", esc(topic))) + p(esc(message).replace(/\n/g, "<br>")), "New contact message");
