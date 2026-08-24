"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Priority, Status } from "@prisma/client";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label, Select, Textarea, FieldError } from "@/components/ui/field";
import { STATUSES, PRIORITIES } from "@/lib/constants";

// The only place a complaint changes. Note what happens after a successful
// PATCH: router.refresh() re-runs the server components on this page, so the
// timeline redraws with the new history row without a full page reload and
// without us duplicating state in the browser.
export function AdminActions({
  complaintId,
  status,
  priority,
}: {
  complaintId: string;
  status: Status;
  priority: Priority;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === "RESOLVED")
    return (
      <Card>
        <CardHeader title="Closed" />
        <p className="px-5 py-4 text-sm text-concrete">
          This complaint is resolved. Its history is locked and cannot be edited — that is
          what makes the record trustworthy. If the problem returns, the resident raises a
          new complaint.
        </p>
      </Card>
    );

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const fd = new FormData(e.currentTarget);

    const res = await fetch(`/api/complaints/${complaintId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: fd.get("status"),
        priority: fd.get("priority"),
        note: String(fd.get("note") ?? "").trim() || undefined,
      }),
    });

    if (!res.ok) {
      setError((await res.json()).error ?? "The update didn't save.");
      setBusy(false);
      return;
    }
    (e.target as HTMLFormElement).reset();
    setBusy(false);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader title="Update this complaint" />
      <form onSubmit={onSubmit} className="space-y-4 px-5 py-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="status">Status</Label>
            <Select id="status" name="status" defaultValue={status}>
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="priority">Priority</Label>
            <Select id="priority" name="priority" defaultValue={priority}>
              {PRIORITIES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div>
          <Label htmlFor="note">Note for the resident (optional)</Label>
          <Textarea
            id="note"
            name="note"
            rows={3}
            placeholder="Plumber scheduled for Tuesday morning."
          />
        </div>
        <FieldError>{error}</FieldError>
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save update"}
          </Button>
          <p className="text-[12px] text-concrete">
            Marking it resolved closes it for good and emails the resident.
          </p>
        </div>
      </form>
    </Card>
  );
}
