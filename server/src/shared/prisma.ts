import { PrismaClient } from "@prisma/client";

// One client for the whole API so every component shares the same connection pool.
export const prisma = new PrismaClient();
