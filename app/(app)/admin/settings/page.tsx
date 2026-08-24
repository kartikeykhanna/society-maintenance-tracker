import { getOverdueThresholdDays } from "@/lib/settings";
import { SettingsForm } from "@/components/settings-form";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const current = await getOverdueThresholdDays();
  return (
    <>
      <p className="eyebrow">Configuration</p>
      <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Settings</h1>
      <div className="mt-7">
        <SettingsForm current={current} />
      </div>
    </>
  );
}
