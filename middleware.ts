import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/app/lib/shared/auth/session";

// Paths that are reachable without a browser session. Auth pages obviously
// need to be reachable while logged out, and the system/cron endpoints below
// authenticate themselves with their own server-to-server Bearer secret
// (see their route handlers) rather than a user's session cookie — a cron
// runner has no cookie to send. Everything else in the app requires a valid
// session.
const PUBLIC_PATHS = new Set(["/login", "/signup"]);

const SYSTEM_BEARER_AUTH_PATHS = new Set([
  "/api/shared/backup",
  "/api/notes/reminders",
  "/api/todos/reminders",
]);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  if (SYSTEM_BEARER_AUTH_PATHS.has(pathname)) {
    // These routes verify a server-side Bearer secret themselves. Do not
    // also require a session cookie here — a cron job has none.
    return NextResponse.next();
  }

  const cookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(cookie);

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
