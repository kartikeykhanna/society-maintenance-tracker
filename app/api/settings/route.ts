import { handle, ok, requireUser, requireAdmin } from "@/lib/api";
import { settingsSchema } from "@/lib/validation";
import { getOverdueThresholdDays, setOverdueThresholdDays } from "@/lib/settings";

// GET /api/settings — any signed-in user may read the threshold (residents see
// "flagged after N days" in the UI). PATCH is admin-only.
export async function GET() {
  return handle(async () => {
    await requireUser();
    return ok({ overdueThresholdDays: await getOverdueThresholdDays() });
  });
}

export async function PATCH(req: Request) {
  return handle(async () => {
    await requireAdmin();
    const { overdueThresholdDays } = settingsSchema.parse(await req.json());
    await setOverdueThresholdDays(overdueThresholdDays);
    return ok({ overdueThresholdDays });
  });
}
