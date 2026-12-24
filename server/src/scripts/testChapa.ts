import "dotenv/config";

const key = process.env.CHAPA_SECRET_KEY || "";
console.log("Key present:", !!key, "| starts with:", key.slice(0, 15));

async function main() {
  const res = await fetch("https://api.chapa.global/v2/payments/hosted", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "Idempotency-Key": "mela-TEST-123456789012",
    },
    body: JSON.stringify({
      amount: 10000,
      currency: "ETB",
      merchant_reference: "TEST-123456789012",
      customer: { email: "test@test.com", first_name: "Test", last_name: "User" },
      customization: { title: "MELA Tickets", description: "Test payment" },
    }),
  });
  const text = await res.text();
  console.log("HTTP status:", res.status);
  console.log("Response:", text);
}

main().catch(console.error);
