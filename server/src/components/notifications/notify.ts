import { prisma } from "../../shared/prisma";
import { sendEmail, type EmailResult } from "./email";
import { sendSMS, type SmsResult } from "./sms";

export interface NotifyPayload {
  title: string;
  message: string;
  type?: string;
  email?: { subject: string; html: string | ((userName: string) => string) };
  sms?: string;
}

export interface NotifyResult { inApp: boolean; email?: EmailResult; sms?: SmsResult }

export interface NotificationRow { userId: string; title: string; message: string; type?: string }

/** Creates an in-app notification and optionally e-mails / texts the user. Never throws. */
export async function notifyUser(userId: string | null | undefined, p: NotifyPayload): Promise<NotifyResult> {
  const out: NotifyResult = { inApp: false };
  if (!userId) return out;
  try {
    const user: any = await prisma.user.findUnique({ where: { id: userId } });
    await prisma.notification.create({ data: { userId, title: p.title, message: p.message, type: p.type || "system" } });
    out.inApp = true;
    if (p.email && user?.email) {
      const html = typeof p.email.html === "function" ? p.email.html(user.name ?? "") : p.email.html;
      out.email = await sendEmail(user.email, p.email.subject, html);
    }
    if (p.sms && user?.phone) out.sms = await sendSMS(user.phone, p.sms);
    if (out.email && !out.email.ok) console.error(`[NOTIFY] e-mail to user failed: ${out.email.error}`);
  } catch (e: any) {
    console.error(`[NOTIFY] notifyUser failed: ${e?.message || e}`);
  }
  return out;
}

/** Creates in-app notifications for several users at once. */
export async function notifyMany(rows: NotificationRow[]): Promise<void> {
  if (!rows.length) return;
  await prisma.notification.createMany({ data: rows.map((r) => ({ ...r, type: r.type || "system" })) });
}
