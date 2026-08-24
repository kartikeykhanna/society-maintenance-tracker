import type { Status } from "@prisma/client";
import { daysSince } from "@/lib/utils";

// ---------------------------------------------------------------------------
// OVERDUE IS A DERIVED FACT, NOT A STORED ONE.
//
// A complaint is overdue if it is still unresolved and it was raised more than
// `thresholdDays` ago. That is a pure function of data we already have, so we
// never need a background job to keep a boolean column in sync. Change the
// threshold from 5 to 3 and every list is correct on the very next page load —
// no backfill, no stale flags.
//
// The nightly cron (app/api/cron/overdue) exists only to SEND EMAIL about
// newly-overdue complaints. Display never depends on it running.
// ---------------------------------------------------------------------------

export function isOverdue(
  c: { status: Status; createdAt: Date | string },
  thresholdDays: number,
) {
  return c.status !== "RESOLVED" && daysSince(c.createdAt) >= thresholdDays;
}

export function daysOpen(c: { createdAt: Date | string; resolvedAt?: Date | null }) {
  const end = c.resolvedAt ? new Date(c.resolvedAt).getTime() : Date.now();
  return Math.floor((end - new Date(c.createdAt).getTime()) / 86_400_000);
}

const PRIORITY_RANK = { HIGH: 0, MEDIUM: 1, LOW: 2 } as const;

/**
 * Admin ordering: overdue first, then High -> Low priority, then oldest first.
 * Done in memory because "overdue" depends on a runtime threshold; the row set
 * is one society's complaints, so this stays cheap. If you ever hit tens of
 * thousands of rows, push it into SQL as a computed ORDER BY on createdAt.
 */
export function sortForAdmin<
  T extends { status: Status; createdAt: Date | string; priority: keyof typeof PRIORITY_RANK },
>(rows: T[], thresholdDays: number) {
  return [...rows].sort((a, b) => {
    const ao = isOverdue(a, thresholdDays) ? 0 : 1;
    const bo = isOverdue(b, thresholdDays) ? 0 : 1;
    if (ao !== bo) return ao - bo;
    const ap = PRIORITY_RANK[a.priority];
    const bp = PRIORITY_RANK[b.priority];
    if (ap !== bp) return ap - bp;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}
