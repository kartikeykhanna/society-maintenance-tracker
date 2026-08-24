import type { Category, Priority, Status } from "@prisma/client";

export const CATEGORIES: { value: Category; label: string }[] = [
  { value: "PLUMBING", label: "Plumbing" },
  { value: "ELECTRICAL", label: "Electrical" },
  { value: "LIFT", label: "Lift" },
  { value: "HOUSEKEEPING", label: "Housekeeping" },
  { value: "SECURITY", label: "Security" },
  { value: "PARKING", label: "Parking" },
  { value: "COMMON_AREA", label: "Common area" },
  { value: "OTHER", label: "Other" },
];

export const STATUSES: { value: Status; label: string }[] = [
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "RESOLVED", label: "Resolved" },
];

export const PRIORITIES: { value: Priority; label: string }[] = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
];

export const categoryLabel = (c: Category) =>
  CATEGORIES.find((x) => x.value === c)?.label ?? c;
export const statusLabel = (s: Status) =>
  STATUSES.find((x) => x.value === s)?.label ?? s;
export const priorityLabel = (p: Priority) =>
  PRIORITIES.find((x) => x.value === p)?.label ?? p;

export const DEFAULT_OVERDUE_DAYS = 5;
export const OVERDUE_SETTING_KEY = "overdueThresholdDays";
