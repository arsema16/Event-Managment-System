import { Prisma } from "@prisma/client";
import { prisma } from "../../shared/prisma";

// User lookups for the other components, so they do not query the user table themselves.

export const getUserById = (id: string) => prisma.user.findUnique({ where: { id } });

export const listAdminIds = async (): Promise<string[]> => {
  const admins = await prisma.user.findMany({ where: { role: "admin" }, select: { id: true } });
  return admins.map((a) => a.id);
};

export const findUsers = (args: Prisma.UserFindManyArgs): Promise<any[]> => prisma.user.findMany(args);

export const countUsers = (where?: Prisma.UserWhereInput) => prisma.user.count({ where });

export const updateUserById = (id: string, data: Prisma.UserUpdateInput, select?: Prisma.UserSelect): Promise<any> =>
  prisma.user.update({ where: { id }, data, ...(select ? { select } : {}) });
