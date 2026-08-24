import { prisma } from "@/lib/prisma";
import { noticeCreateSchema } from "@/lib/validation";
import { handle, ok, requireUser, requireAdmin } from "@/lib/api";
import { sendImportantNoticeEmail } from "@/lib/email";

// GET /api/notices — pinned notices first, then newest first.
// Postgres sorts booleans false < true, so `isImportant: "desc"` puts true on top.
export async function GET() {
  return handle(async () => {
    await requireUser();
    const notices = await prisma.notice.findMany({
      orderBy: [{ isImportant: "desc" }, { createdAt: "desc" }],
      include: { author: { select: { name: true } } },
    });
    return ok({ notices });
  });
}

// POST /api/notices — admin posts a notice.
// If it is marked important, every resident is emailed. We send them with
// Promise.allSettled so one bad address cannot abort the rest, and we await the
// batch so a serverless function doesn't get frozen mid-send. For a society of
// a few hundred flats this is fine; past a few thousand you'd hand the list to
// a queue (or Resend's batch endpoint) and return immediately.
export async function POST(req: Request) {
  return handle(async () => {
    const admin = await requireAdmin();
    const input = noticeCreateSchema.parse(await req.json());

    const notice = await prisma.notice.create({
      data: { ...input, authorId: admin.userId },
    });

    if (notice.isImportant) {
      const residents = await prisma.user.findMany({
        where: { role: "RESIDENT" },
        select: { email: true },
      });
      await Promise.allSettled(
        residents.map((r) =>
          sendImportantNoticeEmail({ to: r.email, title: notice.title, body: notice.body }),
        ),
      );
    }

    return ok({ notice }, 201);
  });
}
