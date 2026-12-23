// Notifications component.
// Responsibility: in-app notifications, e-mail (Gmail/SMTP), SMS (AfroMessage / Africa's Talking) and the ticket-issued message.
// Provides: notifyUser, notifyMany, notifyTicketIssued, sendEmail, sendSMS, the e-mail templates, createNotificationRoutes.
// Requires: nothing from other components. It only reads user and registration rows, and gets its route guards from app.ts.
// Calls go in-process, or over HTTP to the notifications service when NOTIFICATIONS_URL is set (see transport.ts).
export {
  notifyUser, notifyMany, notifyTicketIssued, sendEmail, sendSMS, isEmailConfigured, getEmailProvider,
  isSmsConfigured, getSmsProviderName, refreshNotificationStatus, inProcess,
} from "./transport";
export type { NotifyPayload, NotifyResult } from "./notify";
export {
  sendTicketEmail, verifyEmailConfig, appUrl, esc, formatEtb, formatEat,
  messageTemplate, verifyEmailTemplate, otpTemplate, passwordResetTemplate, kycVerifiedTemplate,
  eventModerationTemplate, eventPromoTemplate, contactNoticeTemplate,
} from "./email";
export type { EmailResult } from "./email";
export { normalizeEthiopianPhone, ticketSmsText } from "./sms";
export type { SmsResult } from "./sms";
export { createNotificationRoutes } from "./routes";
export type { RouteGuards } from "./routes";
