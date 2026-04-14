import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const hashed = await bcrypt.hash("Admin@1234", 10);
  const user = await prisma.user.update({
    where: { email: "arsematefera87@gmail.com" },
    data: { password: hashed, role: "admin" },
  });
  console.log("✓ Admin updated:", user.email, "| role:", user.role);
}

main().catch(console.error).finally(() => prisma.$disconnect());
