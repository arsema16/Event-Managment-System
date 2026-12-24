import "dotenv/config";
import { sendEmail, getEmailProvider, isEmailConfigured } from "../components/notifications/email";

async function main() {
  console.log("Email provider:", getEmailProvider());
  console.log("Email configured:", isEmailConfigured());

  const result = await sendEmail(
    "arsema2328@gmail.com",
    "MELA Test Email",
    "<h1>MELA Test</h1><p>This is a test email from your MELA event platform.</p>"
  );
  console.log("Result:", JSON.stringify(result, null, 2));
}

main().catch(console.error);
