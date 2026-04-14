import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const email    = "arsematefera87@gmail.com";
  const password = "Admin@1234";
  const name     = "EventFlow Admin";

  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing) {
    // Update role to admin in case it was created as a regular user
    await prisma.user.update({ where: { email }, data: { role: "admin" } });
    console.log(`✓ Admin already exists — role confirmed as admin`);
    console.log(`  Email:    ${email}`);
    console.log(`  Password: ${password}`);
    return;
  }

  const hashed = await bcrypt.hash(password, 10);
  await prisma.user.create({
    data: { name, email, password: hashed, role: "admin" },
  });

  console.log("✓ Admin user created successfully");
  console.log(`  Email:    ${email}`);
  console.log(`  Password: ${password}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
