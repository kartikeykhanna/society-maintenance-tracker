import { prisma } from "@/lib/prisma";
import { handle, ok, requireAdmin } from "@/lib/api";
import { getOverdueThresholdDays } from "@/lib/settings";

// GET /api/stats — numbers for the admin dashboard.
//
// groupBy pushes the counting into Postgres: it returns 3 rows for statuses and
// 8 for categories instead of shipping every complaint to Node to be tallied.
// That difference doesn't matter at 50 complaints and matters a lot at 50,000 —
// building it the right way now costs nothing.
export async function GET() {
  return handle(async () => {
    await requireAdmin();
    const thresholdDays = await getOverdueThresholdDays();
    const cutoff = new Date(Date.now() - thresholdDays * 86_400_000);

    const [byStatus, byCategory, byPriority, total, overdue, resolvedRows] = await Promise.all([
      prisma.complaint.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.complaint.groupBy({ by: ["category"], _count: { _all: true } }),
      prisma.complaint.groupBy({ by: ["priority"], _count: { _all: true } }),
      prisma.complaint.count(),
      prisma.complaint.count({
        where: { status: { not: "RESOLVED" }, createdAt: { lt: cutoff } },
      }),
      prisma.complaint.findMany({
        where: { status: "RESOLVED", resolvedAt: { not: null } },
        select: { createdAt: true, resolvedAt: true },
      }),
    ]);

    const avgResolutionDays = resolvedRows.length
      ? Number(
          (
            resolvedRows.reduce(
              (sum, r) => sum + (r.resolvedAt!.getTime() - r.createdAt.getTime()),
              0,
            ) /
            resolvedRows.length /
            86_400_000
          ).toFixed(1),
        )
      : null;

    return ok({
      total,
      overdue,
      thresholdDays,
      avgResolutionDays,
      byStatus: byStatus.map((r) => ({ key: r.status, count: r._count._all })),
      byCategory: byCategory.map((r) => ({ key: r.category, count: r._count._all })),
      byPriority: byPriority.map((r) => ({ key: r.priority, count: r._count._all })),
    });
  });
}
