"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { X } from "lucide-react";
import { Select, Input, Label } from "@/components/ui/field";
import { CATEGORIES, STATUSES, PRIORITIES } from "@/lib/constants";

// Filters live in the URL, not in React state. Two reasons that matters:
// the admin can bookmark or share "all high-priority lift complaints", and the
// page stays a server component — changing a filter triggers a fresh server
// render with a new WHERE clause instead of filtering an array in the browser.
export function AdminFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();

  function set(key: string, value: string) {
    const next = new URLSearchParams(sp.toString());
    value ? next.set(key, value) : next.delete(key);
    router.replace(`${pathname}?${next.toString()}`);
  }

  const hasFilters = Array.from(sp.keys()).length > 0;

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <div>
        <Label htmlFor="f-status">Status</Label>
        <Select id="f-status" value={sp.get("status") ?? ""} onChange={(e) => set("status", e.target.value)}>
          <option value="">All</option>
          {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
      </div>
      <div>
        <Label htmlFor="f-category">Category</Label>
        <Select id="f-category" value={sp.get("category") ?? ""} onChange={(e) => set("category", e.target.value)}>
          <option value="">All</option>
          {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </Select>
      </div>
      <div>
        <Label htmlFor="f-priority">Priority</Label>
        <Select id="f-priority" value={sp.get("priority") ?? ""} onChange={(e) => set("priority", e.target.value)}>
          <option value="">All</option>
          {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </Select>
      </div>
      <div>
        <Label htmlFor="f-from">Filed from</Label>
        <Input id="f-from" type="date" value={sp.get("from") ?? ""} onChange={(e) => set("from", e.target.value)} />
      </div>
      <div>
        <Label htmlFor="f-to">Filed until</Label>
        <Input id="f-to" type="date" value={sp.get("to") ?? ""} onChange={(e) => set("to", e.target.value)} />
      </div>
      {hasFilters && (
        <button
          onClick={() => router.replace(pathname)}
          className="col-span-full inline-flex w-fit items-center gap-1.5 text-[13px] text-concrete hover:text-ink"
        >
          <X size={13} /> Clear filters
        </button>
      )}
    </div>
  );
}
