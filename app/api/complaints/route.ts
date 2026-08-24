import { prisma } from "@/lib/prisma";
import { complaintCreateSchema } from "@/lib/validation";
import { handle, ok, requireUser } from "@/lib/api";
import { getOverdueThresholdDays } from "@/lib/settings";
import { isOverdue, sortForAdmin } from "@/lib/overdue";
import type { Prisma } from "@prisma/client";

// ---------------------------------------------------------------------------
// GET /api/complaints
// One endpoint, two audiences. A resident always gets only their own rows —
// enforced on the server, not by hiding a button. An admin gets everything,
// filtered by whatever query params they passed, and sorted overdue-first.
//
// Query params: ?status=OPEN&category=LIFT&priority=HIGH&from=2026-01-01&to=...&q=lift
// ---------------------------------------------------------------------------
export async function GET(req: Request) {
  return handle(async () => {
    const session = await requireUser();
    const sp = new URL(req.url).searchParams;

    const where: Prisma.ComplaintWhereInput = {};
    if (session.role === "RESIDENT") where.residentId = session.userId;

    const status = sp.get("status");
    const category = sp.get("category");
    const priority = sp.get("priority");
    const from = sp.get("from");
    const to = sp.get("to");
    const q = sp.get("q");

    if (status) where.status = status as never;
    if (category) where.category = category as never;
    if (priority) where.priority = priority as never;
    if (from || to) {
      // `to` is a date with no time, so push it to the end of that day —
      // otherwise "until today" would exclude everything raised today.
      where.createdAt = {
        ...(from ? { gte: new Date(from) } : {}),
        ...(to ? { lte: new Date(new Date(to).setHours(23, 59, 59, 999)) } : {}),
      };
    }
    if (q)
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ];

    const [rows, thresholdDays] = await Promise.all([
      prisma.complaint.findMany({
        where,
        orderBy: { createdAt: "desc" },
        include: {
          resident: { select: { id: true, name: true, flatNumber: true, email: true } },
          _count: { select: { events: true } },
        },
      }),
      getOverdueThresholdDays(),
    ]);

    const withFlag = rows.map((c) => ({ ...c, isOverdue: isOverdue(c, thresholdDays) }));
    const data = session.role === "ADMIN" ? sortForAdmin(withFlag, thresholdDays) : withFlag;

    return ok({ complaints: data, thresholdDays });
  });
}

// ---------------------------------------------------------------------------
// POST /api/complaints — a resident raises a complaint.
//
// The complaint row and its first history row are written inside a transaction:
// either both land or neither does. A complaint with no "CREATED" event would
// be a hole in the audit trail, so we make that impossible rather than unlikely.
// ---------------------------------------------------------------------------
export async function POST(req: Request) {
  return handle(async () => {
    const session = await requireUser();
    const input = complaintCreateSchema.parse(await req.json());

    const complaint = await prisma.$transaction(async (tx) => {
      const created = await tx.complaint.create({
        data: {
          title: input.title,
          description: input.description,
          category: input.category,
          photoUrl: input.photoUrl ?? null,
          photoId: input.photoId ?? null,
          residentId: session.userId,
        },
      });
      await tx.complaintEvent.create({
        data: {
          complaintId: created.id,
          actorId: session.userId,
          type: "CREATED",
          toStatus: "OPEN",
          note: "Complaint raised.",
        },
      });
      return created;
    });

    return ok({ complaint }, 201);
  });
}
