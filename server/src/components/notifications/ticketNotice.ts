import { prisma } from "../../shared/prisma";
import { sendTicketEmail, appUrl, isEmailConfigured, type EmailResult } from "./email";
import { sendSMS, ticketSmsText, isSmsConfigured, normalizeEthiopianPhone } from "./sms";

// Ticket e-mail and SMS are transactional: they go out whenever the channel is configured, whatever the
// marketing preferences say. An in-app "ticket" notification containing the ticket code is the dedupe key,
// so calling this twice for the same order sends nothing the second time.
const inFlight = new Set<string>();

/** Tells the buyer their ticket is ready (in-app, e-mail with QR, SMS). Never throws. */
export async function notifyTicketIssued(registrationId: string): Promise<void> {
  if (inFlight.has(registrationId)) return;
  inFlight.add(registrationId);
  try {
    const reg: any = await prisma.registration.findUnique({
      where: { id: registrationId },
      include: { event: true, tier: true, user: true },
    });
    if (!reg) { console.warn(`[NOTIFY] registration ${registrationId} not found`); return; }

    const already = await prisma.notification.findFirst({
      where: { userId: reg.userId, type: "ticket", message: { contains: reg.ticketCode } },
    });
    if (already) return;

    const qty = reg.quantity ?? 1;
    const tierName = reg.tier?.name || reg.ticketType || "General Admission";
    const message = `Your ${qty}x ${tierName} ticket for ${reg.event.title} is confirmed. Ticket ID ${reg.ticketCode}.`;
    try {
      await prisma.notification.create({ data: { userId: reg.userId, title: "Ticket confirmed", message, type: "ticket" } });
    } catch (e: any) { console.error(`[NOTIFY] in-app notification failed: ${e?.message || e}`); }

    const name = reg.attendeeName || reg.user?.name || "there";
    const to = reg.attendeeEmail || reg.user?.email;
    if (to && isEmailConfigured()) {
      const r = await sendTicketEmail(to, {
        name, eventTitle: reg.event.title, eventDate: reg.event.date, venue: reg.event.location, city: reg.event.city,
        tierName, quantity: qty, totalAmount: reg.totalAmount ?? 0, ticketCode: reg.ticketCode,
      }).catch((e: any): EmailResult => ({ ok: false, provider: "none", error: e?.message || String(e) }));
      if (!r.ok) console.error(`[NOTIFY] ticket e-mail failed for ${reg.ticketCode}: ${r.error}`);
    } else if (to) console.warn(`[NOTIFY] e-mail not configured; ticket e-mail skipped for ${reg.ticketCode}`);

    const phone = normalizeEthiopianPhone(reg.user?.phone);
    if (phone && isSmsConfigured()) {
      const r = await sendSMS(phone, ticketSmsText({
        eventTitle: reg.event.title, quantity: qty, tierName, ticketCode: reg.ticketCode,
        link: `${appUrl()}/tickets/${reg.ticketCode}`,
      }));
      if (!r.ok) console.error(`[NOTIFY] ticket SMS failed for ${reg.ticketCode}: ${r.error}`);
    }
  } catch (e: any) {
    console.error(`[NOTIFY] notifyTicketIssued failed: ${e?.message || e}`);
  } finally {
    inFlight.delete(registrationId);
  }
}
