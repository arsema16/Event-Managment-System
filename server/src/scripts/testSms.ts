import "dotenv/config";
import { sendSMS, getSmsProviderName } from "../components/notifications/sms";

const to = process.argv[2] || "+251911000001";
console.log("SMS provider:", getSmsProviderName());

sendSMS(to, "MELA: This is a test SMS from your event ticketing platform.")
  .then((r) => console.log("Result:", JSON.stringify(r, null, 2)))
  .catch(console.error);
