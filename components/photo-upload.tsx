"use client";

import { useState } from "react";
import { ImagePlus, X, Loader2 } from "lucide-react";
import { Label } from "@/components/ui/field";

export type UploadedPhoto = { url: string; publicId: string } | null;

// THE UPLOAD DANCE, IN THREE STEPS
// 1. Ask our server for a signature (it holds the Cloudinary secret).
// 2. POST the file straight to Cloudinary from the browser.
// 3. Keep only the returned URL — that string is what goes in our database.
// The image bytes never pass through our server, which keeps us under
// serverless request-size limits and off the critical path.

export function PhotoUpload({ onChange }: { onChange: (p: UploadedPhoto) => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    if (!file.type.startsWith("image/")) return setError("Pick an image file.");
    if (file.size > 8 * 1024 * 1024) return setError("Keep the photo under 8 MB.");

    setBusy(true);
    try {
      const sigRes = await fetch("/api/uploads/signature", { method: "POST" });
      if (!sigRes.ok) throw new Error("Photo uploads aren't set up yet.");
      const sig = await sigRes.json();

      const form = new FormData();
      form.append("file", file);
      form.append("api_key", sig.apiKey);
      form.append("timestamp", String(sig.timestamp));
      form.append("folder", sig.folder);
      form.append("signature", sig.signature);

      const up = await fetch(sig.uploadUrl, { method: "POST", body: form });
      if (!up.ok) {
        const detail = await up.json().catch(() => null);
        throw new Error(detail?.error?.message ?? `Cloudinary rejected the upload (${up.status}).`);
      }
      const json = await up.json();

      setPreview(json.secure_url);
      onChange({ url: json.secure_url, publicId: json.public_id });
    } catch (e) {
      setError(e instanceof Error ? e.message : "The upload failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function clear() {
    setPreview(null);
    onChange(null);
  }

  return (
    <div>
      <Label>Photo (optional)</Label>
      {preview ? (
        <div className="relative w-fit">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Attached photo" className="h-36 rounded-[6px] border border-hairline object-cover" />
          <button
            type="button"
            onClick={clear}
            aria-label="Remove photo"
            className="absolute -right-2 -top-2 rounded-full bg-ink p-1 text-paper"
          >
            <X size={13} />
          </button>
        </div>
      ) : (
        <label className="flex h-24 cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-dashed border-hairline bg-card text-sm text-concrete hover:border-ink hover:text-ink">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}
          {busy ? "Uploading…" : "Add a photo of the problem"}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={busy}
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          />
        </label>
      )}
      {error && <p className="mt-1.5 text-[13px] text-overdue">{error}</p>}
    </div>
  );
}
