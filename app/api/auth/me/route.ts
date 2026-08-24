import { getSession } from "@/lib/auth";
import { ok } from "@/lib/api";

// GET /api/auth/me — who am I? Used by client components that need the role.
export async function GET() {
  return ok({ user: await getSession() });
}
