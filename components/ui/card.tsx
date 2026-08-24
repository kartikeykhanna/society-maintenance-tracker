import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("rounded-card border border-hairline bg-card shadow-card", className)}>
      {children}
    </div>
  );
}

export function CardHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
      <h2 className="font-display text-sm font-semibold uppercase tracking-eyebrow">{title}</h2>
      {action}
    </div>
  );
}

export function EmptyState({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="px-5 py-14 text-center">
      <p className="font-display text-base font-semibold">{title}</p>
      <p className="mt-1.5 text-sm text-concrete">{hint}</p>
    </div>
  );
}
