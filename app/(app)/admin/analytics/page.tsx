import { prisma } from "@/lib/prisma";
import { getOverdueThresholdDays } from "@/lib/settings";
import { Card, CardHeader } from "@/components/ui/card";
import { StatusPie, CategoryBars } from "@/components/stats-charts";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

function Metric({ label, value, tone }: { label: string; value: string | number; tone?: "alert" }) {
  return (
    <Card className="px-5 py-4">
      <p className="eyebrow">{label}</p>
      <p className={cn("mt-1.5 font-display text-3xl font-bold", tone === "alert" && "text-overdue")}>
        {value}
      </p>
    </Card>
  );
}

export default async function AnalyticsPage() {
  const thresholdDays = await getOverdueThresholdDays();
  const cutoff = new Date(Date.now() - thresholdDays * 86_400_000);

  const [byStatus, byCategory, total, overdue, resolved] = await Promise.all([
    prisma.complaint.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.complaint.groupBy({ by: ["category"], _count: { _all: true } }),
    prisma.complaint.count(),
    prisma.complaint.count({ where: { status: { not: "RESOLVED" }, createdAt: { lt: cutoff } } }),
    prisma.complaint.findMany({
      where: { status: "RESOLVED", resolvedAt: { not: null } },
      select: { createdAt: true, resolvedAt: true },
    }),
  ]);

  const avgDays = resolved.length
    ? (
        resolved.reduce((s, r) => s + (r.resolvedAt!.getTime() - r.createdAt.getTime()), 0) /
        resolved.length /
        86_400_000
      ).toFixed(1)
    : "—";

  return (
    <>
      <p className="eyebrow">Reporting</p>
      <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Analytics</h1>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Total complaints" value={total} />
        <Metric label={`Overdue · over ${thresholdDays}d`} value={overdue} tone="alert" />
        <Metric label="Resolved" value={byStatus.find((s) => s.status === "RESOLVED")?._count._all ?? 0} />
        <Metric label="Avg days to resolve" value={avgDays} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="By status" />
          <div className="px-3 py-4">
            <StatusPie data={byStatus.map((s) => ({ key: s.status, count: s._count._all }))} />
          </div>
        </Card>
        <Card>
          <CardHeader title="By category" />
          <div className="px-3 py-4">
            <CategoryBars data={byCategory.map((c) => ({ key: c.category, count: c._count._all }))} />
          </div>
        </Card>
      </div>
    </>
  );
}
