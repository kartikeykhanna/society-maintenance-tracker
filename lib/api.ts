import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getSession, type SessionPayload } from "@/lib/auth";

// Small helpers so every route handler returns the same JSON shape and the
// same status codes. Consistency here is what makes the frontend simple.

export const ok = <T,>(data: T, status = 200) => NextResponse.json(data, { status });

export const fail = (message: string, status = 400, extra?: unknown) =>
  NextResponse.json({ error: message, details: extra }, { status });

/** 401 = "I don't know who you are". 403 = "I know who you are, and no". */
export class HttpError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function requireUser(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) throw new HttpError("You need to sign in.", 401);
  return session;
}

export async function requireAdmin(): Promise<SessionPayload> {
  const session = await requireUser();
  if (session.role !== "ADMIN") throw new HttpError("Admins only.", 403);
  return session;
}

/** Wraps a handler so thrown errors become clean JSON instead of a 500 page. */
export function handle(fn: () => Promise<NextResponse>) {
  return fn().catch((err: unknown) => {
    if (err instanceof HttpError) return fail(err.message, err.status);
    if (err instanceof ZodError)
      return fail("Some fields need fixing.", 422, err.flatten().fieldErrors);
    console.error("[api]", err);
    return fail("Something went wrong on our side.", 500);
  });
}
