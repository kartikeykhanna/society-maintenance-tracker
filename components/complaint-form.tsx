"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea, FieldError } from "@/components/ui/field";
import { PhotoUpload, type UploadedPhoto } from "@/components/photo-upload";
import { CATEGORIES } from "@/lib/constants";

export function ComplaintForm() {
  const router = useRouter();
  const [photo, setPhoto] = useState<UploadedPhoto>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const fd = new FormData(e.currentTarget);

    const res = await fetch("/api/complaints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: fd.get("title"),
        description: fd.get("description"),
        category: fd.get("category"),
        photoUrl: photo?.url ?? null,
        photoId: photo?.publicId ?? null,
      }),
    });
    const json = await res.json();

    if (!res.ok) {
      setError(json.error ?? "The complaint didn't save.");
      setBusy(false);
      return;
    }
    router.push(`/complaints/${json.complaint.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div>
        <Label htmlFor="title">What's the problem?</Label>
        <Input id="title" name="title" required maxLength={120} placeholder="Lift stuck between 3rd and 4th floor" />
      </div>

      <div>
        <Label htmlFor="category">Category</Label>
        <Select id="category" name="category" required defaultValue="PLUMBING">
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <Label htmlFor="description">Details</Label>
        <Textarea
          id="description"
          name="description"
          required
          rows={5}
          maxLength={4000}
          placeholder="When it started, where exactly, and anything the technician should know."
        />
      </div>

      <PhotoUpload onChange={setPhoto} />
      <FieldError>{error}</FieldError>

      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          {busy ? "Filing…" : "File the complaint"}
        </Button>
        <Button type="button" variant="secondary" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
