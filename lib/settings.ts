import { prisma } from "@/lib/prisma";
import { DEFAULT_OVERDUE_DAYS, OVERDUE_SETTING_KEY } from "@/lib/constants";

// The overdue threshold lives in the database rather than an env var so the
// admin can change it from the settings page. Env vars require a redeploy;
// a settings row takes effect on the next request.

export async function getOverdueThresholdDays(): Promise<number> {
  const row = await prisma.setting.findUnique({ where: { key: OVERDUE_SETTING_KEY } });
  const n = Number(row?.value);
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_OVERDUE_DAYS;
}

export async function setOverdueThresholdDays(days: number) {
  return prisma.setting.upsert({
    where: { key: OVERDUE_SETTING_KEY },
    update: { value: String(days) },
    create: { key: OVERDUE_SETTING_KEY, value: String(days) },
  });
}
