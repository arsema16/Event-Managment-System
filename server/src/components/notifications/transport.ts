import { prisma } from "../../shared/prisma";
import * as local from "./notify";
import { notifyTicketIssued as localTicketIssued } from "./ticketNotice";
import * as email from "./email";
import * as sms from "./sms";
import * as remote from "./remote";
import type { NotifyPayload, NotifyResult, NotificationRow } from "./notify";
import type { EmailResult } from "./email";
import type { SmsResult } from "./sms";

// The functions other components call. Without NOTIFICATIONS_URL they run in-process; with it they go to the
// notifications service over HTTP. Either way they do not throw.
const useRemote = () => !!remote.remoteUrl();

export async function notifyUser(userId: string | null | undefined, p: NotifyPayload): Promise<NotifyResult> {
  if (!useRemote()) return local.notifyUser(userId, p);
  if (!userId) return { inApp: false };
  let emailPart: { subject: string; html: string } | undefined;
  if (p.email) {
    let html: string;
    if (typeof p.email.html === "function") {
      // A function cannot cross the wire, so render it here with the user's name.
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } }).catch(() => null);
      html = p.email.html(user?.name ?? "");
    } else html = p.email.html;
    emailPart = { subject: p.email.subject, html };
  }
  return remote.remoteNotifyUser(userId, { ...p, email: emailPart });
}

export async function notifyMany(rows: NotificationRow[]): Promise<void> {
  if (!useRemote()) return local.notifyMany(rows);
  if (!rows.length) return;
  return remote.remoteNotifyMany(rows);
}

export async function notifyTicketIssued(registrationId: string): Promise<void> {
  return useRemote() ? remote.remoteTicketIssued(registrationId) : localTicketIssued(registrationId);
}

export function sendEmail(to: string, subject: string, html: string, attachments?: email.EmailAttachment[]): Promise<EmailResult> {
  return useRemote() ? remote.remoteSendEmail(to, subject, html) : email.sendEmail(to, subject, html, attachments);
}

export function sendSMS(to: string, body: string): Promise<SmsResult> {
  return useRemote() ? remote.remoteSendSms(to, body) : sms.sendSMS(to, body);
}

export const getEmailProvider = () => (useRemote() ? remote.cachedStatus().email.provider : email.getEmailProvider());
export const isEmailConfigured = () => (useRemote() ? remote.cachedStatus().email.configured : email.isEmailConfigured());
export const getSmsProviderName = () => (useRemote() ? remote.cachedStatus().sms.provider : sms.getSmsProviderName());
export const isSmsConfigured = () => (useRemote() ? remote.cachedStatus().sms.configured : sms.isSmsConfigured());

/** Waits for a fresh status from the service (no-op in-process). Used by /api/health. */
export const refreshNotificationStatus = () => (useRemote() ? remote.refreshStatus() : Promise.resolve());

/** The in-process implementations, used by the notifications service itself. */
export const inProcess = {
  notifyUser: local.notifyUser,
  notifyMany: local.notifyMany,
  notifyTicketIssued: localTicketIssued,
  sendEmail: email.sendEmail,
  sendSMS: sms.sendSMS,
  getEmailProvider: email.getEmailProvider,
  isEmailConfigured: email.isEmailConfigured,
  getSmsProviderName: sms.getSmsProviderName,
  isSmsConfigured: sms.isSmsConfigured,
};
