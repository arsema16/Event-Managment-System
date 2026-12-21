/**
 * smsService — reusable SMS notification component (sandbox/mock).
 *
 * In production, swap the sendSMS implementation to call a real
 * SMS provider (e.g. Twilio, AfricasTalking, Chapa SMS).
 * The interface (sendSMS, sendTicketSMS, sendPromoSMS) stays the same.
 *
 * Current mode: SANDBOX — logs messages to console and returns a
 * fake message SID. No real SMS is sent.
 */

export type SMSResult = {
  success: boolean;
  sid: string;      // e.g. "SMS-SANDBOX-A3F7B2"
  to: string;
  body: string;
};

function generateSid(): string {
  return "SMS-SANDBOX-" + Math.random().toString(36).slice(2, 8).toUpperCase();
}

/**
 * Core send function. Replace the body with a real provider SDK call.
 */
export async function sendSMS(to: string, body: string): Promise<SMSResult> {
  const sid = generateSid();

  // ── SANDBOX: log instead of sending ──────────────────────────────────────
  console.log(`[SMS SANDBOX] → ${to}`);
  console.log(`[SMS SANDBOX]   SID : ${sid}`);
  console.log(`[SMS SANDBOX]   Body: ${body}`);
  // ─────────────────────────────────────────────────────────────────────────

  // To switch to a real provider, replace the above with e.g.:
  // const client = new TwilioClient(process.env.TWILIO_SID, process.env.TWILIO_AUTH);
  // const msg = await client.messages.create({ to, from: process.env.TWILIO_FROM, body });
  // return { success: true, sid: msg.sid, to, body };

  return { success: true, sid, to, body };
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
    `EventFlow: Hi ${userName}! Your ${ticketType} ticket for "${eventTitle}" is confirmed.\n` +
    `Ticket code: ${shortCode}\nShow this at the gate. 🎟️`;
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
  let body =
    `EventFlow: Hi ${userName}! 🎉 Don't miss "${eventTitle}" on ${eventDate}.`;
  if (discountCode) {
    body += ` Use code ${discountCode} for a discount!`;
  }
  body += " Book now at EventFlow.";
  return sendSMS(phone, body);
}
