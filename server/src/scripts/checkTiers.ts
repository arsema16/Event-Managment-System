import "dotenv/config";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function main() {
  const tiers = await prisma.ticketTier.findMany({
    include: { event: { select: { title: true, status: true } } },
    orderBy: { createdAt: "asc" },
  });
  if (!tiers.length) { console.log("No tiers found."); return; }
  console.log("\nAll tiers:\n");
  tiers.forEach((t) => {
    console.log(`  [${t.active ? "ACTIVE  " : "INACTIVE"}] ${t.name} | ${t.event.title} (event: ${t.event.status}) | sold: ${t.sold}/${t.capacity} | id: ${t.id}`);
  });
}

main().catch(console.error).finally(() => prisma.$disconnect());
