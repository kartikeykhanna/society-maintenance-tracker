import { SignJWT, jwtVerify } from "jose";
import type { Role } from "@prisma/client";

// ---------------------------------------------------------------------------
// EDGE-SAFE session code. Middleware runs in the Edge runtime, which has no
// Node APIs and forbids `next/headers`. So anything middleware needs lives
// here, and only here: no bcrypt, no cookies(), no Prisma.
//
// This split is not cosmetic — importing lib/auth.ts into middleware.ts is a
// build error, and it is one of the most common ways a Next.js app breaks the
// first time it is deployed.
// ---------------------------------------------------------------------------

const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? "dev-only-insecure-secret-change-me",
);

export const SESSION_COOKIE = "smt_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export type SessionPayload = {
  userId: string;
  role: Role;
  name: string;
  email: string;
};

/**
 * A JWT is: {"userId":"...","role":"ADMIN"} + a signature made with JWT_SECRET.
 * Anyone can read it — it is signed, not encrypted — but nobody can forge one
 * without the secret. That is what lets the server trust it without a DB lookup.
 */
export async function signSession(payload: SessionPayload) {
  return new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(SECRET);
}

export async function verifySession(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET);
    return payload as unknown as SessionPayload;
  } catch {
    return null; // expired, tampered with, or signed with a different secret
  }
}
