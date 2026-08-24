import { prisma } from "@/lib/prisma";
import { handle, ok, fail } from "@/lib/api";
import { getOverdueThresholdDays } from "@/lib/settings";
import { sendOverdueEmail } from "@/lib/email";
import { daysSince } from "@/lib/utils";

export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// GET /api/cron/overdue — run once a day by Vercel Cron (or cron-job.org).
//
// IMPORTANT: this job does NOT decide what is overdue for display. Overdue is
// computed on read from createdAt + threshold, so the lists are correct even if
// this job never runs. All this does is (a) append an OVERDUE_FLAGGED history
// row and (b) email the resident — once. `overdueNotifiedAt` is the "already
// told them" marker that makes re-running the job harmless (idempotent).
//
// Auth: cron services can't log in, so we use a shared secret in the
// Authorization header. Without it, anyone who found this URL could spam every
// resident by hitting refresh.
// ---------------------------------------------------------------------------
export async function GET(req: Request) {
  return handle(async () => {
    const secret = process.env.CRON_SECRET;
    const auth = req.headers.get("authorization");
    if (secret && auth !== `Bearer ${secret}`) return fail("Not authorised.", 401);

    const thresholdDays = await getOverdueThresholdDays();
    const cutoff = new Date(Date.now() - thresholdDays * 86_400_000);

    const due = await prisma.complaint.findMany({
      where: {
        status: { not: "RESOLVED" },
        createdAt: { lt: cutoff },
        overdueNotifiedAt: null, // the idempotency guard
      },
      include: { resident: { select: { name: true, email: true } } },
      take: 200, // bound the work so one run can't time out
    });

    for (const c of due) {
      await prisma.$transaction([
        prisma.complaintEvent.create({
          data: {
            complaintId: c.id,
            type: "OVERDUE_FLAGGED",
            note: `Open for ${daysSince(c.createdAt)} days (threshold: ${thresholdDays}).`,
          },
        }),
        prisma.complaint.update({
          where: { id: c.id },
          data: { overdueNotifiedAt: new Date() },
        }),
      ]);
      await sendOverdueEmail({
        to: c.resident.email,
        residentName: c.resident.name,
        title: c.title,
        complaintId: c.id,
        days: daysSince(c.createdAt),
      });
    }

    return ok({ flagged: due.length, thresholdDays });
  });
}
