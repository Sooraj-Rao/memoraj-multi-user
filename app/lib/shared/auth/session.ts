import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE_NAME = "memoraj_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

const getSecretKey = () => {
  const secret = process.env.SESSION_SECRET;

  if (!secret) {
    throw new Error(
      "SESSION_SECRET is not defined. Set a long random string in your environment.",
    );
  }

  return new TextEncoder().encode(secret);
};

export type SessionPayload = {
  userId: string;
};

// Signs a short, server-issued session token. The payload only ever carries
// the user id that was resolved server-side at login time — never anything
// supplied directly by the client.
export const createSessionToken = async (
  payload: SessionPayload,
): Promise<string> => {
  return new SignJWT({ userId: payload.userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSecretKey());
};

// Verifies a session token and returns the authenticated user id, or null if
// the token is missing, malformed, expired, or has a bad signature. This is
// the ONLY place a userId should ever be derived from a request.
export const verifySessionToken = async (
  token: string | undefined | null,
): Promise<SessionPayload | null> => {
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (typeof payload.userId !== "string" || !payload.userId) return null;
    return { userId: payload.userId };
  } catch {
    return null;
  }
};
