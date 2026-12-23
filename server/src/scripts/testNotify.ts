// Sends one real test message. Usage: npm run test:email -- you@example.com   |   npm run test:sms -- 0911223344
import "dotenv/config";
import {
  sendTicketEmail, verifyEmailConfig, getEmailProvider, sendSMS, getSmsProviderName, normalizeEthiopianPhone, ticketSmsText,
} from "../components/notifications";

async function main() {
  const [kind, target] = process.argv.slice(2);
  if (kind === "email") {
    if (!target) throw new Error("Usage: npm run test:email -- you@example.com");
    console.log(`Provider: ${getEmailProvider()}`);
    const v = await verifyEmailConfig();
    console.log("SMTP login check:", v.ok ? "OK" : `FAILED - ${v.error}`);
    if (!v.ok) return process.exit(1);
    const r = await sendTicketEmail(target, {
      name: "Test User", eventTitle: "MELA Test Event", eventDate: new Date(Date.now() + 7 * 864e5), venue: "Millennium Hall", city: "Addis Ababa",
      tierName: "General", quantity: 2, totalAmount: 1000, ticketCode: "TKT-0000-TST",
    });
    console.log("Result:", r);
    return process.exit(r.ok ? 0 : 1);
  }
  if (kind === "sms") {
    if (!target) throw new Error("Usage: npm run test:sms -- 0911223344");
    console.log(`Provider: ${getSmsProviderName()} | normalised: ${normalizeEthiopianPhone(target)}`);
    const r = await sendSMS(target, ticketSmsText({ eventTitle: "MELA Test Event", quantity: 2, tierName: "General", ticketCode: "TKT-0000-TST" }));
    console.log("Result:", r);
    return process.exit(r.ok ? 0 : 1);
  }
  throw new Error("First argument must be 'email' or 'sms'");
}
main().catch((e) => { console.error(e.message || e); process.exit(1); });
