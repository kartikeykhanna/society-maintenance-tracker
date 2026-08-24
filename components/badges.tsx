import type { Priority, Status } from "@prisma/client";
import { cn } from "@/lib/utils";
import { statusLabel, priorityLabel, categoryLabel } from "@/lib/constants";
import type { Category } from "@prisma/client";

const chip =
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-eyebrow";

const statusStyle: Record<Status, string> = {
  OPEN: "bg-open-wash text-open",
  IN_PROGRESS: "bg-progress-wash text-progress",
  RESOLVED: "bg-resolved-wash text-resolved",
};

export function StatusBadge({ status }: { status: Status }) {
  return <span className={cn(chip, statusStyle[status])}>{statusLabel(status)}</span>;
}

const priorityStyle: Record<Priority, string> = {
  HIGH: "border-overdue text-overdue",
  MEDIUM: "border-hairline text-graphite",
  LOW: "border-hairline text-concrete",
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span className={cn(chip, "border bg-card", priorityStyle[priority])}>
      {priorityLabel(priority)}
    </span>
  );
}

export function CategoryBadge({ category }: { category: Category }) {
  return <span className={cn(chip, "bg-paper text-graphite")}>{categoryLabel(category)}</span>;
}

export function OverdueBadge({ days }: { days: number }) {
  return (
    <span className={cn(chip, "bg-overdue text-white")}>Overdue · {days}d</span>
  );
}
