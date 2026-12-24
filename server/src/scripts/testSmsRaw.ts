import "dotenv/config";

const token = process.env.AFROMESSAGE_TOKEN || "";
const identifier = process.env.AFROMESSAGE_IDENTIFIER || "";

async function main() {
  console.log("Token present:", !!token);
  console.log("Identifier:", identifier);

  // Try v1 endpoint
  const body = { to: "+251956457728", message: "MELA test SMS", from: identifier };
  console.log("Sending:", JSON.stringify(body));

  const res = await fetch("https://api.afromessage.com/api/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
  });

  const text = await res.text();
  console.log("Status:", res.status);
  console.log("Response:", text);
}

main().catch(console.error);
