import { cookies } from "next/headers";

export const COOKIE_NAME = process.env.ADMIN!;
export const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const isRequestAuthorized = async (): Promise<boolean> => {
  const store = await cookies();
  const value = store.get(COOKIE_NAME)?.value;
  return Boolean(process.env.ADMIN) && value === process.env.ADMIN;
};
