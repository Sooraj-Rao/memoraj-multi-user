import { cookies } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/app/lib/shared/auth/session";

// Resolves the authenticated user id strictly from the server-side session
// cookie. Never accept a userId passed in from the client (form fields,
// query params, request body, etc.) — this function is the single source of
// truth for "who is making this request".
export const getCurrentUserId = async (): Promise<string | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  return session?.userId ?? null;
};

// Same as getCurrentUserId, but throws for code paths that must never run
// without an authenticated user (server actions/mutations). Route handlers
// that need a custom 401 JSON response should call getCurrentUserId instead
// and handle the null case themselves.
export const requireCurrentUserId = async (): Promise<string> => {
  const userId = await getCurrentUserId();
  if (!userId) {
    throw new Error("Not authenticated.");
  }
  return userId;
};
