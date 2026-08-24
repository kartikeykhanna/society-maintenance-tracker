import { Pin } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { formatDateTime, cn } from "@/lib/utils";
import { Card, EmptyState } from "@/components/ui/card";
import { NoticeComposer } from "@/components/notice-composer";

export const dynamic = "force-dynamic";

export default async function NoticesPage() {
  const session = await getSession();
  // Postgres sorts false before true, so `desc` on a boolean pins the important
  // ones to the top; createdAt breaks ties within each group.
  const notices = await prisma.notice.findMany({
    orderBy: [{ isImportant: "desc" }, { createdAt: "desc" }],
    include: { author: { select: { name: true } } },
  });

  return (
    <>
      <p className="eyebrow">From the committee</p>
      <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Notice board</h1>

      <div className="mt-7 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-3">
          {notices.length === 0 ? (
            <Card>
              <EmptyState title="The board is empty" hint="Notices from the committee will appear here." />
            </Card>
          ) : (
            notices.map((n) => (
              <Card key={n.id} className={cn(n.isImportant && "border-hivis-deep/40 bg-hivis-wash")}>
                <div className="px-5 py-4">
                  <div className="flex items-center gap-2">
                    {n.isImportant && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 font-mono text-[10px] uppercase tracking-eyebrow text-hivis">
                        <Pin size={9} /> Pinned
                      </span>
                    )}
                    <span className="ml-auto font-mono text-[11px] text-concrete">
                      {formatDateTime(n.createdAt)}
                    </span>
                  </div>
                  <h2 className="mt-2 font-display text-lg font-semibold">{n.title}</h2>
                  <p className="mt-1.5 whitespace-pre-wrap text-[15px] leading-relaxed text-graphite">
                    {n.body}
                  </p>
                  <p className="mt-3 font-mono text-[11px] text-concrete">Posted by {n.author.name}</p>
                </div>
              </Card>
            ))
          )}
        </div>

        {session!.role === "ADMIN" && (
          <div className="h-fit">
            <NoticeComposer />
          </div>
        )}
      </div>
    </>
  );
}
