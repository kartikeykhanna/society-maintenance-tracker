import type { Status } from "@prisma/client";
import { formatDateTime } from "@/lib/utils";
import { statusLabel } from "@/lib/constants";
import { cn } from "@/lib/utils";

type Event = {
  id: string;
  type: string;
  fromStatus: Status | null;
  toStatus: Status | null;
  note: string | null;
  createdAt: Date | string;
  actor: { name: string; role: string } | null;
};

const dot: Record<string, string> = {
  CREATED: "bg-ink",
  STATUS_CHANGED: "bg-progress",
  PRIORITY_CHANGED: "bg-concrete",
  OVERDUE_FLAGGED: "bg-overdue",
};

function headline(e: Event) {
  switch (e.type) {
    case "CREATED":
      return "Complaint filed";
    case "STATUS_CHANGED":
      return `${e.fromStatus ? statusLabel(e.fromStatus) : "—"} → ${e.toStatus ? statusLabel(e.toStatus) : "—"}`;
    case "PRIORITY_CHANGED":
      return "Priority changed";
    case "OVERDUE_FLAGGED":
      return "Flagged as overdue";
    default:
      return e.type;
  }
}

// THE SIGNATURE ELEMENT: a works-ticket strip. Every row is one append-only
// history record — the timestamp is monospaced because it is a record, not prose.
export function ComplaintTimeline({ events }: { events: Event[] }) {
  return (
    <ol className="relative pl-6">
      <span className="absolute left-[5px] top-2 h-[calc(100%-1rem)] w-px bg-hairline" aria-hidden />
      {events.map((e) => (
        <li key={e.id} className="relative pb-6 last:pb-0">
          <span
            className={cn("absolute -left-6 top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-paper", dot[e.type] ?? "bg-concrete")}
            aria-hidden
          />
          <p className="font-display text-[13px] font-semibold uppercase tracking-wide">
            {headline(e)}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-concrete">
            {formatDateTime(e.createdAt)}
            {e.actor ? ` · ${e.actor.name}` : " · system"}
          </p>
          {e.note && (
            <p className="mt-2 border-l-2 border-hivis pl-3 text-sm leading-relaxed text-graphite">
              {e.note}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
