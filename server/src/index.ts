import "dotenv/config";
import { app } from "./app";
import { expireStalePending } from "./components/payments";

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`[ENV] RESEND_API_KEY set=${!!process.env.RESEND_API_KEY}`);
});

// Release the seats held by abandoned checkouts (older than 30 minutes) every five minutes.
setInterval(() => { expireStalePending().catch((e) => console.error("[payments] expiry sweep failed", e)); }, 5 * 60 * 1000);
