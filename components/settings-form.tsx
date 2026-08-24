"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/field";

export function SettingsForm({ current }: { current: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMsg(null);
    const days = new FormData(e.currentTarget).get("overdueThresholdDays");
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ overdueThresholdDays: days }),
    });
    if (!res.ok) setError((await res.json()).error ?? "That didn't save.");
    else setMsg("Saved. Every list reflects the new threshold immediately.");
    setBusy(false);
    router.refresh();
  }

  return (
    <Card className="max-w-lg">
      <CardHeader title="Overdue threshold" />
      <form onSubmit={onSubmit} className="space-y-4 px-5 py-4">
        <p className="text-sm leading-relaxed text-graphite">
          A complaint is flagged as overdue once it has been unresolved for this many days.
          Because the flag is calculated when a page loads rather than stored, changing this
          number updates every existing complaint at once.
        </p>
        <div>
          <Label htmlFor="days">Days before a complaint is flagged</Label>
          <Input
            id="days"
            name="overdueThresholdDays"
            type="number"
            min={1}
            max={90}
            defaultValue={current}
            required
            className="max-w-[120px]"
          />
        </div>
        <FieldError>{error}</FieldError>
        {msg && <p className="text-[13px] text-resolved">{msg}</p>}
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save threshold"}
        </Button>
      </form>
    </Card>
  );
}
