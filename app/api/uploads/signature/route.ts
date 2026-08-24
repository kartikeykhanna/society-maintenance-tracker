import { buildUploadSignature } from "@/lib/cloudinary";
import { handle, ok, fail, requireUser } from "@/lib/api";

// POST /api/uploads/signature
// "May I upload a photo?" -> a one-minute-ish permission slip for Cloudinary.
// Requires a logged-in user so strangers can't burn through your upload quota.
export async function POST() {
  return handle(async () => {
    await requireUser();
    const sig = buildUploadSignature();
    if (!sig) return fail("Photo uploads are not configured on this server.", 503);
    return ok(sig);
  });
}
