import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// `cn` merges Tailwind classes and lets a later class win over an earlier one
// (e.g. cn("px-2", "px-4") => "px-4"). Without twMerge both would be emitted
// and the winner would depend on CSS source order, which is a coin flip.
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDateTime(d: Date | string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(d));
}

export function formatDate(d: Date | string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(d));
}

export function daysSince(d: Date | string) {
  const ms = Date.now() - new Date(d).getTime();
  return Math.floor(ms / 86_400_000);
}

export function relativeDays(d: Date | string) {
  const n = daysSince(d);
  if (n === 0) return "today";
  if (n === 1) return "1 day ago";
  return `${n} days ago`;
}
