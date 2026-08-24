import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getOverdueThresholdDays } from "@/lib/settings";
import { isOverdue } from "@/lib/overdue";
import { daysSince, formatDate, cn } from "@/lib/utils";
import { Card, EmptyState } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge, CategoryBadge, OverdueBadge } from "@/components/badges";

// A SERVER COMPONENT. It runs on the server only, so it can query Postgres
// directly — no fetch, no API round trip, no JavaScript shipped for this list.
// The REST API still exists (and is what the docs describe) for mobile clients
// and for the interactive parts of the app, but a read-only page like this is
// faster and simpler without it.
export const dynamic = "force-dynamic";

export default async function MyComplaintsPage() {
  const session = await getSession();
  const [complaints, thresholdDays] = await Promise.all([
    prisma.complaint.findMany({
      where: { residentId: session!.userId },
      orderBy: { createdAt: "desc" },
    }),
    getOverdueThresholdDays(),
  ]);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">{session!.name}</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">My complaints</h1>
          <p className="mt-1.5 text-sm text-concrete">
            Anything unresolved after {thresholdDays} days is flagged for the committee.
          </p>
        </div>
        <Link href="/complaints/new">
          <Button>
            <Plus size={15} /> Raise a complaint
          </Button>
        </Link>
      </div>

      <div className="mt-7 space-y-3">
        {complaints.length === 0 ? (
          <Card>
            <EmptyState
              title="Nothing filed yet"
              hint="When something breaks in your flat or the common areas, raise it here and track it to close."
            />
          </Card>
        ) : (
          complaints.map((c) => {
            const overdue = isOverdue(c, thresholdDays);
            return (
              <Link key={c.id} href={`/complaints/${c.id}`} className="block">
                <Card
                  className={cn(
                    "transition-colors hover:border-ink",
                    overdue && "hazard-edge",
                  )}
                >
                  <div className={cn("px-5 py-4", overdue && "pl-7")}>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={c.status} />
                      <CategoryBadge category={c.category} />
                      {overdue && <OverdueBadge days={daysSince(c.createdAt)} />}
                      <span className="ml-auto font-mono text-[11px] text-concrete">
                        {formatDate(c.createdAt)}
                      </span>
                    </div>
                    <h2 className="mt-2.5 font-display text-base font-semibold">{c.title}</h2>
                    <p className="mt-1 line-clamp-1 text-sm text-concrete">{c.description}</p>
                  </div>
                </Card>
              </Link>
            );
          })
        )}
      </div>
    </>
  );
}
