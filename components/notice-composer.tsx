"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea, FieldError } from "@/components/ui/field";

export function NoticeComposer() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/notices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: fd.get("title"),
        body: fd.get("body"),
        isImportant: fd.get("isImportant") === "on",
      }),
    });
    if (!res.ok) {
      setError((await res.json()).error ?? "The notice didn't post.");
      setBusy(false);
      return;
    }
    (e.target as HTMLFormElement).reset();
    setBusy(false);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader title="Post a notice" />
      <form onSubmit={onSubmit} className="space-y-4 px-5 py-4">
        <div>
          <Label htmlFor="n-title">Title</Label>
          <Input id="n-title" name="title" required placeholder="Water tank cleaning on Saturday" />
        </div>
        <div>
          <Label htmlFor="n-body">Details</Label>
          <Textarea id="n-body" name="body" rows={4} required placeholder="Supply will be off from 10am to 2pm." />
        </div>
        <label className="flex items-start gap-2.5 rounded-[6px] bg-hivis-wash px-3 py-2.5">
          <input type="checkbox" name="isImportant" className="mt-0.5 accent-ink" />
          <span className="text-[13px] leading-snug text-graphite">
            <strong className="text-ink">Mark as important.</strong> Pins it to the top of the
            board and emails every resident straight away.
          </span>
        </label>
        <FieldError>{error}</FieldError>
        <Button type="submit" disabled={busy}>
          {busy ? "Posting…" : "Post notice"}
        </Button>
      </form>
    </Card>
  );
}
