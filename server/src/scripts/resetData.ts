// Wipes every application table (never _prisma_migrations) and restarts identities. Run before `seed`.
import "dotenv/config";
import { prisma } from "../shared/prisma";

async function main() {
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (!rows.length) { console.log("No tables to reset."); return; }
  const list = rows.map((r) => `"public"."${r.tablename}"`).join(", ");
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
  console.log(`Reset ${rows.length} tables: ${rows.map((r) => r.tablename).join(", ")}`);
}

main().catch((e) => { console.error(e); process.exit(1) }).finally(() => prisma.$disconnect());
