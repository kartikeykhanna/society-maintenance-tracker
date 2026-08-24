import { clearSessionCookie } from "@/lib/auth";
import { ok } from "@/lib/api";

// POST /api/auth/logout — expire the cookie. There is no server state to clear,
// which is the whole point (and the whole limitation) of stateless JWTs.
export async function POST() {
  clearSessionCookie();
  return ok({ ok: true });
}
