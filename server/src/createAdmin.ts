import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const hashed = await bcrypt.hash("Admin@1234", 10);
  const user = await prisma.user.upsert({
    where: { email: "arsematefera87@gmail.com" },
    update: { password: hashed, role: "admin" },
    create: { name: "Admin", email: "arsematefera87@gmail.com", password: hashed, role: "admin" },
  });
  console.log("✓ Admin ready:", user.email, "| role:", user.role);
}

main().catch(console.error).finally(() => prisma.$disconnect());
