import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

// ---------------------------------------------------------------------------
// Middleware runs before every matched request, at the CDN edge, before any
// page code. It is the cheap first gate: no cookie -> bounce to /login without
// ever touching the database.
//
// It is NOT the security boundary. Middleware protects *pages*; the real checks
// live in the API routes (requireUser / requireAdmin), because that is where the
// data actually leaves the building. Treat this as a convenience redirect.
// ---------------------------------------------------------------------------

const ADMIN_PREFIX = "/admin";
const PUBLIC = ["/login", "/register"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySession(token) : null;

  if (PUBLIC.includes(pathname)) {
    if (session) {
      const url = req.nextUrl.clone();
      url.pathname = session.role === "ADMIN" ? "/admin" : "/complaints";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  if (!session) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (pathname.startsWith(ADMIN_PREFIX) && session.role !== "ADMIN") {
    const url = req.nextUrl.clone();
    url.pathname = "/complaints";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/login", "/register", "/complaints/:path*", "/notices/:path*", "/admin/:path*"],
};
