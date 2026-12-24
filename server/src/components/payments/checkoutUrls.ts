import { prisma } from "../../shared/prisma";

// The hosted checkout URL is kept in the settings table so a buyer can resume an unpaid order from their history.
const urlKey = (reference: string) => `chapa_url:${reference}`;

export const rememberCheckoutUrl = (reference: string, url: string) =>
  Promise.resolve(prisma.setting.upsert({ where: { key: urlKey(reference) }, update: { value: url }, create: { key: urlKey(reference), value: url } }))
    .catch(() => undefined);

export const forgetCheckoutUrl = (reference: string) =>
  Promise.resolve(prisma.setting.deleteMany({ where: { key: urlKey(reference) } })).catch(() => undefined);

export const getPendingCheckoutUrl = async (reference: string): Promise<string | null> => {
  const row = await prisma.setting.findUnique({ where: { key: urlKey(reference) } });
  return row?.value ?? null;
};
