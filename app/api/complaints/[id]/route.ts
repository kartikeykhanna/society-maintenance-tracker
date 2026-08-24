import { prisma } from "@/lib/prisma";
import { complaintUpdateSchema } from "@/lib/validation";
import { handle, ok, fail, requireUser, requireAdmin, HttpError } from "@/lib/api";
import { getOverdueThresholdDays } from "@/lib/settings";
import { isOverdue } from "@/lib/overdue";
import { sendStatusChangeEmail } from "@/lib/email";

type Ctx = { params: { id: string } };

// GET /api/complaints/:id — the complaint plus its full history, oldest first.
// A resident may only read their own; the check is a WHERE clause, not a UI rule.
export async function GET(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const session = await requireUser();
    const complaint = await prisma.complaint.findUnique({
      where: { id: params.id },
      include: {
        resident: { select: { id: true, name: true, flatNumber: true, email: true } },
        events: {
          orderBy: { createdAt: "asc" },
          include: { actor: { select: { name: true, role: true } } },
        },
      },
    });
    if (!complaint) throw new HttpError("That complaint doesn't exist.", 404);
    if (session.role !== "ADMIN" && complaint.residentId !== session.userId)
      throw new HttpError("That complaint isn't yours.", 403);

    const thresholdDays = await getOverdueThresholdDays();
    return ok({ complaint: { ...complaint, isOverdue: isOverdue(complaint, thresholdDays) } });
  });
}

// ---------------------------------------------------------------------------
// PATCH /api/complaints/:id — admin changes status and/or priority.
//
// Three rules live here, and they live here *only* — the UI merely reflects them:
//   1. RESOLVED is terminal. Once closed, no further edits. Postgres can't
//      express "this column may not change after value X", so the application
//      owns that rule and the audit log proves it was respected.
//   2. Every accepted change appends an immutable ComplaintEvent.
//   3. The row update and the history rows share one transaction.
// The email is sent *after* the transaction commits — never inside it, or a
// slow mail API would hold a database lock open.
// ---------------------------------------------------------------------------
export async function PATCH(req: Request, { params }: Ctx) {
  return handle(async () => {
    const admin = await requireAdmin();
    const input = complaintUpdateSchema.parse(await req.json());

    const existing = await prisma.complaint.findUnique({
      where: { id: params.id },
      include: { resident: { select: { name: true, email: true } } },
    });
    if (!existing) throw new HttpError("That complaint doesn't exist.", 404);
    if (existing.status === "RESOLVED")
      return fail("This complaint is resolved and can no longer be changed.", 409);

    const statusChanged = !!input.status && input.status !== existing.status;
    const priorityChanged = !!input.priority && input.priority !== existing.priority;
    if (!statusChanged && !priorityChanged) return ok({ complaint: existing, changed: false });

    const updated = await prisma.$transaction(async (tx) => {
      const c = await tx.complaint.update({
        where: { id: params.id },
        data: {
          ...(statusChanged ? { status: input.status } : {}),
          ...(priorityChanged ? { priority: input.priority } : {}),
          ...(input.status === "RESOLVED" ? { resolvedAt: new Date() } : {}),
        },
      });

      if (statusChanged)
        await tx.complaintEvent.create({
          data: {
            complaintId: c.id,
            actorId: admin.userId,
            type: "STATUS_CHANGED",
            fromStatus: existing.status,
            toStatus: input.status,
            note: input.note?.trim() || null,
          },
        });

      if (priorityChanged)
        await tx.complaintEvent.create({
          data: {
            complaintId: c.id,
            actorId: admin.userId,
            type: "PRIORITY_CHANGED",
            note: `Priority set to ${input.priority}.${input.note ? ` ${input.note}` : ""}`,
          },
        });

      return c;
    });

    if (statusChanged)
      await sendStatusChangeEmail({
        to: existing.resident.email,
        residentName: existing.resident.name,
        complaintId: updated.id,
        title: updated.title,
        from: existing.status,
        to_: updated.status,
        note: input.note,
      });

    return ok({ complaint: updated, changed: true });
  });
}
