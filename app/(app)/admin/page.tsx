import Link from "next/link";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { getOverdueThresholdDays } from "@/lib/settings";
import { isOverdue, sortForAdmin } from "@/lib/overdue";
import { daysSince, formatDate, cn } from "@/lib/utils";
import { Card, CardHeader, EmptyState } from "@/components/ui/card";
import { StatusBadge, PriorityBadge, CategoryBadge, OverdueBadge } from "@/components/badges";
import { AdminFilters } from "@/components/admin-filters";

export const dynamic = "force-dynamic";

type Search = { status?: string; category?: string; priority?: string; from?: string; to?: string };

export default async function AdminQueuePage({ searchParams }: { searchParams: Search }) {
  const where: Prisma.ComplaintWhereInput = {};
  if (searchParams.status) where.status = searchParams.status as never;
  if (searchParams.category) where.category = searchParams.category as never;
  if (searchParams.priority) where.priority = searchParams.priority as never;
  if (searchParams.from || searchParams.to) {
    where.createdAt = {
      ...(searchParams.from ? { gte: new Date(searchParams.from) } : {}),
      ...(searchParams.to
        ? { lte: new Date(new Date(searchParams.to).setHours(23, 59, 59, 999)) }
        : {}),
    };
  }

  const [rows, thresholdDays] = await Promise.all([
    prisma.complaint.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { resident: { select: { name: true, flatNumber: true } } },
    }),
    getOverdueThresholdDays(),
  ]);

  // Overdue first, then High → Low, then oldest first. See lib/overdue.ts.
  const complaints = sortForAdmin(rows, thresholdDays);
  const overdueCount = complaints.filter((c) => isOverdue(c, thresholdDays)).length;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Committee view</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Complaint queue</h1>
        </div>
        <div className="flex gap-6">
          <div>
            <p className="font-display text-2xl font-bold">{complaints.length}</p>
            <p className="eyebrow">Showing</p>
          </div>
          <div>
            <p className={cn("font-display text-2xl font-bold", overdueCount && "text-overdue")}>
              {overdueCount}
            </p>
            <p className="eyebrow">Overdue · {thresholdDays}d</p>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <AdminFilters />
      </div>

      <Card className="mt-6 overflow-hidden">
        <CardHeader title="Sorted by urgency" />
        {complaints.length === 0 ? (
          <EmptyState title="No complaints match" hint="Try widening the filters, or clear them to see everything." />
        ) : (
          <ul className="divide-y divide-hairline">
            {complaints.map((c) => {
              const overdue = isOverdue(c, thresholdDays);
              return (
                <li key={c.id} className={cn(overdue && "hazard-edge bg-overdue-wash/40")}>
                  <Link
                    href={`/complaints/${c.id}`}
                    className={cn("block px-5 py-4 hover:bg-paper", overdue && "pl-7")}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={c.status} />
                      <PriorityBadge priority={c.priority} />
                      <CategoryBadge category={c.category} />
                      {overdue && <OverdueBadge days={daysSince(c.createdAt)} />}
                      <span className="ml-auto font-mono text-[11px] text-concrete">
                        {formatDate(c.createdAt)}
                      </span>
                    </div>
                    <p className="mt-2.5 font-display text-[15px] font-semibold">{c.title}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-concrete">
                      {c.resident.name}
                      {c.resident.flatNumber ? ` · Flat ${c.resident.flatNumber}` : ""}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
