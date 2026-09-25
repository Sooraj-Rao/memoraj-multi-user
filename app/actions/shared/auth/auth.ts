"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connectDB } from "@/app/db/mongo";
import User from "@/app/db/schemas/auth/user-schema";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  createSessionToken,
} from "@/app/lib/shared/auth/session";

const PASSWORD_MIN_LENGTH = 8;

const normalizeEmail = (value: FormDataEntryValue | null) =>
  String(value || "")
    .trim()
    .toLowerCase();

const setSessionCookie = async (userId: string) => {
  const token = await createSessionToken({ userId });
  const store = await cookies();

  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
};

export const SignupAction = async (formData: FormData) => {
  const email = normalizeEmail(formData.get("email"));
  const password = String(formData.get("password") || "");
  const confirmPassword = String(formData.get("confirmPassword") || "");

  if (!email || !email.includes("@")) {
    redirect("/signup?error=invalid_email");
  }

  if (password.length < PASSWORD_MIN_LENGTH) {
    redirect("/signup?error=weak_password");
  }

  if (password !== confirmPassword) {
    redirect("/signup?error=password_mismatch");
  }

  await connectDB();

  const existing = await User.findOne({ email }).select("_id").lean();
  if (existing) {
    redirect("/signup?error=email_taken");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await User.create({ email, passwordHash });

  await setSessionCookie(user._id.toString());

  redirect("/");
};

export const LoginAction = async (formData: FormData) => {
  const email = normalizeEmail(formData.get("email"));
  const password = String(formData.get("password") || "");

  if (!email || !password) {
    redirect("/login?error=1");
  }

  await connectDB();

  const user = await User.findOne({ email }).select("+passwordHash").lean();

  if (!user) {
    redirect("/login?error=1");
  }

  const matches = await bcrypt.compare(password, user.passwordHash);

  if (!matches) {
    redirect("/login?error=1");
  }

  await setSessionCookie(user._id.toString());

  redirect("/");
};

export const LogoutAction = async () => {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
  redirect("/login");
};
