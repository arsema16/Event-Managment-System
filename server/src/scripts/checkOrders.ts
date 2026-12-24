import "dotenv/config";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function main() {
  const orders = await prisma.registration.findMany({
    orderBy: { createdAt: "desc" },
    take: 10,
    include: { user: { select: { email: true, phone: true } }, event: { select: { title: true } } },
  });

  if (!orders.length) { console.log("No orders found."); return; }

  console.log("\nLast 10 orders:\n");
  orders.forEach((o: any) => {
    console.log(`  [${o.status}] ${o.ticketCode} | ${o.event.title} | ${o.user.email} | phone: ${o.user.phone || "NONE"} | ETB ${o.totalAmount}`);
  });
}

main().catch(console.error).finally(() => prisma.$disconnect());
