import { Prisma } from "@prisma/client";
import { prisma } from "../../shared/prisma";

// Read and check-in access to registrations for the scanner and reports components.

/** Orders that count as sold tickets. */
export const PAID_STATUSES = ["confirmed", "checked-in"];

export const findRegistrations = (args: Prisma.RegistrationFindManyArgs): Promise<any[]> => prisma.registration.findMany(args);

/** Same as findRegistrations but only for paid orders. */
export const findPaidRegistrations = (args: Prisma.RegistrationFindManyArgs): Promise<any[]> =>
  prisma.registration.findMany({ ...args, where: { ...args.where, status: { in: PAID_STATUSES } } });

export const countRegistrations = (where?: Prisma.RegistrationWhereInput) => prisma.registration.count({ where });

export const aggregateRegistrations = (args: Prisma.RegistrationAggregateArgs): Promise<any> => prisma.registration.aggregate(args);

export const findRegistrationByCode = (ticketCode: string, include?: Prisma.RegistrationInclude): Promise<any> =>
  prisma.registration.findUnique({ where: { ticketCode }, ...(include ? { include } : {}) });

export const findRegistrationById = (id: string, include?: Prisma.RegistrationInclude): Promise<any> =>
  prisma.registration.findUnique({ where: { id }, ...(include ? { include } : {}) });

export const countOrdersForEvent = (eventId: string) => prisma.registration.count({ where: { eventId } });

/** Number of people admitted so far (a 2-ticket order admits two on its single scan). */
export async function countAdmitted(eventId: string): Promise<number> {
  const agg = await prisma.registration.aggregate({ where: { eventId, status: "checked-in" }, _sum: { quantity: true } });
  return agg?._sum?.quantity || 0;
}

/** Atomic claim: only one of several concurrent scans can flip confirmed to checked-in. */
export async function claimCheckIn(id: string, at: Date): Promise<boolean> {
  const claimed = await prisma.registration.updateMany({ where: { id, status: "confirmed" }, data: { status: "checked-in", checkedInAt: at } });
  return !!claimed && claimed.count > 0;
}

/** Manual toggle from the attendee list. */
export const setCheckedIn = (id: string, checkedIn: boolean) =>
  prisma.registration.update({
    where: { id },
    data: checkedIn ? { status: "checked-in", checkedInAt: new Date() } : { status: "confirmed", checkedInAt: null },
  });

export const markCheckedInByCode = (ticketCode: string, include?: Prisma.RegistrationInclude): Promise<any> =>
  prisma.registration.update({ where: { ticketCode }, data: { status: "checked-in" }, ...(include ? { include } : {}) });

// Transactions are created with the order, so reports read them through here.
export const findTransactions = (args: Prisma.TransactionFindManyArgs): Promise<any[]> => prisma.transaction.findMany(args);
export const aggregateTransactions = (args: Prisma.TransactionAggregateArgs): Promise<any> => prisma.transaction.aggregate(args);

/** Orders and money spent per user, for the admin user list. */
export async function spendByUser(): Promise<Map<string, { orders: number; spend: number }>> {
  const grouped = await prisma.registration.groupBy({
    by: ["userId"], where: { status: { in: PAID_STATUSES } }, _sum: { totalAmount: true }, _count: { _all: true },
  });
  const rows = (grouped ?? []) as any[];
  return new Map(rows.map((r) => [r.userId, { orders: r._count?._all ?? 0, spend: Number(r._sum?.totalAmount ?? 0) || 0 }]));
}
