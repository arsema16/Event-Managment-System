import { prisma } from "./prisma";

export const DEFAULT_SETTINGS = {
  platformFeePercent: "5",
  currency: "ETB",
  requireEventApproval: "true",
  enforce2fa: "true",
};

export type SettingKey = keyof typeof DEFAULT_SETTINGS;

export const getSettings = async (): Promise<Record<SettingKey, string>> => {
  const rows = await prisma.setting.findMany();
  const out: Record<string, string> = { ...DEFAULT_SETTINGS };
  rows.forEach((r) => { out[r.key] = r.value; });
  return out as Record<SettingKey, string>;
};

export const setSetting = (key: SettingKey, value: string) =>
  prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
