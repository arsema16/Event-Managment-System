/**
 * smsService — reusable SMS notification component via Africa's Talking.
 *
 * Sandbox mode:  set AT_USERNAME="sandbox" in .env
 * Live mode:     set AT_USERNAME="your_actual_username" and AT_API_KEY to your live key
 *
 * Required .env variables:
 *   AT_API_KEY   — your Africa's Talking API key
 *   AT_USERNAME  — "sandbox" for testing, or your AT username for live
 *   AT_SENDER_ID — optional sender name (e.g. "EventFlow"), leave blank for sandbox
 */

import AfricasTalking from "africastalking";

function getClient() {
  const apiKey   = process.env.AT_API_KEY   || "";
  const username = process.env.AT_USERNAME  || "sandbox";
  console.log(`[SMS] AT_API_KEY set=${!!apiKey} | AT_USERNAME=${username}`);
  if (!apiKey) {
    console.warn("[SMS] AT_API_KEY not set — SMS will be logged only");
    return null;
  }
  return AfricasTalking({ apiKey, username });
}

export type SMSResult = {
  success: boolean;
  sid: string;
  to: string;
  body: string;
};

/**
 * Core send function. Falls back to console log if no API key is configured.
 */
export async function sendSMS(to: string, body: string): Promise<SMSResult> {
  const client = getClient();

  if (!client) {
    const sid = "SMS-LOG-" + Math.random().toString(36).slice(2, 8).toUpperCase();
    console.log(`[SMS LOG] → ${to}`);
    console.log(`[SMS LOG]   Body: ${body}`);
    return { success: false, sid, to, body };
  }

  try {
    const sms    = client.SMS;
    const senderId = process.env.AT_SENDER_ID || undefined;

    const response = await sms.send({
      to: [to],
      message: body,
      ...(senderId ? { from: senderId } : {}),
    });

    const recipient = response.SMSMessageData?.Recipients?.[0];
    const sid = recipient?.messageId || "SMS-AT-" + Date.now();
    const status = recipient?.status || "unknown";

    console.log(`[SMS] Sent to ${to} | Status: ${status} | ID: ${sid}`);
    return { success: status === "Success", sid, to, body };
  } catch (err) {
    console.error("[SMS] Send failed:", err);
    return { success: false, sid: "", to, body };
  }
}

/** Sends a booking confirmation SMS after ticket purchase. */
export async function sendTicketSMS(
  phone: string,
  userName: string,
  eventTitle: string,
  ticketCode: string,
  ticketType: string,
): Promise<SMSResult> {
  const shortCode = ticketCode.slice(0, 8).toUpperCase();
  const body =
    `EventFlow: Hi ${userName}! Your ${ticketType} ticket for "${eventTitle}" is confirmed. ` +
    `Ticket code: ${shortCode}. Show this at the gate.`;
  return sendSMS(phone, body);
}

/** Sends a promotional SMS to a user about an upcoming event. */
export async function sendPromoSMS(
  phone: string,
  userName: string,
  eventTitle: string,
  eventDate: string,
  discountCode?: string,
): Promise<SMSResult> {
  let body = `EventFlow: Hi ${userName}! Don't miss "${eventTitle}" on ${eventDate}.`;
  if (discountCode) body += ` Use code ${discountCode} for a discount!`;
  body += " Book now on EventFlow.";
  return sendSMS(phone, body);
}
