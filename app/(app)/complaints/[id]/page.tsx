import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getOverdueThresholdDays } from "@/lib/settings";
import { isOverdue } from "@/lib/overdue";
import { daysSince, formatDateTime } from "@/lib/utils";
import { Card, CardHeader } from "@/components/ui/card";
import { StatusBadge, PriorityBadge, CategoryBadge, OverdueBadge } from "@/components/badges";
import { ComplaintTimeline } from "@/components/complaint-timeline";
import { AdminActions } from "@/components/admin-actions";

export const dynamic = "force-dynamic";

export default async function ComplaintDetailPage({ params }: { params: { id: string } }) {
  const session = await getSession();
  const complaint = await prisma.complaint.findUnique({
    where: { id: params.id },
    include: {
      resident: { select: { name: true, flatNumber: true } },
      events: { orderBy: { createdAt: "asc" }, include: { actor: { select: { name: true, role: true } } } },
    },
  });

  // Authorisation, not just navigation: a resident guessing another ID gets a 404.
  if (!complaint) notFound();
  if (session!.role !== "ADMIN" && complaint.residentId !== session!.userId) notFound();

  const thresholdDays = await getOverdueThresholdDays();
  const overdue = isOverdue(complaint, thresholdDays);

  return (
    <>
      <Link
        href={session!.role === "ADMIN" ? "/admin" : "/complaints"}
        className="inline-flex items-center gap-1.5 text-[13px] text-concrete hover:text-ink"
      >
        <ArrowLeft size={14} /> Back
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={complaint.status} />
              <PriorityBadge priority={complaint.priority} />
              <CategoryBadge category={complaint.category} />
              {overdue && <OverdueBadge days={daysSince(complaint.createdAt)} />}
            </div>
            <h1 className="mt-3 font-display text-3xl font-bold leading-tight tracking-tight">
              {complaint.title}
            </h1>
            <p className="mt-2 font-mono text-[11px] text-concrete">
              #{complaint.id.slice(-8).toUpperCase()} · {complaint.resident.name}
              {complaint.resident.flatNumber ? ` · Flat ${complaint.resident.flatNumber}` : ""} ·
              filed {formatDateTime(complaint.createdAt)}
            </p>
          </div>

          <Card>
            <CardHeader title="Description" />
            <p className="whitespace-pre-wrap px-5 py-4 text-[15px] leading-relaxed text-graphite">
              {complaint.description}
            </p>
            {complaint.photoUrl && (
              <div className="border-t border-hairline px-5 py-4">
                <p className="eyebrow mb-2">Attached photo</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={complaint.photoUrl}
                  alt="Photo attached to the complaint"
                  className="max-h-96 rounded-[6px] border border-hairline"
                />
              </div>
            )}
          </Card>

          {session!.role === "ADMIN" && (
            <AdminActions
              complaintId={complaint.id}
              status={complaint.status}
              priority={complaint.priority}
            />
          )}
        </div>

        <Card className="h-fit">
          <CardHeader title="History" />
          <div className="px-5 py-5">
            <ComplaintTimeline events={complaint.events} />
          </div>
        </Card>
      </div>
    </>
  );
}
