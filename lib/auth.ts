import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  signSession,
  verifySession,
  type SessionPayload,
} from "@/lib/session";

export { SESSION_COOKIE, signSession, verifySession };
export type { SessionPayload };

// ---------------------------------------------------------------------------
// NODE-ONLY auth helpers: password hashing and cookie handling.
//
// 1. bcrypt is one-way: "hunter2" -> "$2a$10$Xy…". You cannot run it backwards.
//    To check a login we hash what was typed and compare hashes, so a database
//    leak never exposes anyone's actual password. The "10" is a cost factor —
//    higher is slower to crack and slower to log in. 10 is the sane default.
//
// 2. The signed token goes in an httpOnly cookie. httpOnly means browser
//    JavaScript cannot read it, which blocks the usual way tokens get stolen.
//    The browser attaches it to every request to our domain automatically, so
//    the frontend never has to remember to send it.
//
// TRADEOFF vs database sessions: stateless JWTs are fast (no DB hit per
// request) but cannot be revoked before they expire. Removing a committee
// member means waiting out the 7 days or rotating JWT_SECRET (which signs
// everyone out). For a society app that is a fair trade; a bank would instead
// store a session row and check it every request.
// ---------------------------------------------------------------------------

export function hashPassword(plain: string) {
  return bcrypt.hash(plain, 10);
}

export function verifyPassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash);
}

/** Read the logged-in user inside a Server Component or Route Handler. */
export async function getSession(): Promise<SessionPayload | null> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySession(token);
}

export function setSessionCookie(token: string) {
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax", // sent on normal navigation, not on cross-site form posts
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export function clearSessionCookie() {
  cookies().set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
}
