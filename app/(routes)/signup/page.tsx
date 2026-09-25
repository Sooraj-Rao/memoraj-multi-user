import Link from "next/link";
import { SignupAction } from "@/app/actions/shared/auth/auth";

const ERROR_MESSAGES: Record<string, string> = {
  invalid_email: "Please enter a valid email address.",
  weak_password: "Password must be at least 8 characters.",
  password_mismatch: "Passwords do not match.",
  email_taken: "An account with this email already exists.",
};

const SignupPage = async ({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) => {
  const params = await searchParams;
  const errorMessage = params?.error ? ERROR_MESSAGES[params.error] || "Something went wrong." : null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-black px-4">
      <form
        action={SignupAction}
        className="w-full max-w-xs space-y-4 rounded-2xl border border-zinc-800 bg-zinc-950 p-6"
      >
        <h1 className="text-center text-lg font-medium text-white">
          Create your MemoRaj account
        </h1>

        <input
          type="email"
          name="email"
          autoFocus
          required
          placeholder="Email"
          className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-white outline-none transition placeholder:text-zinc-600 focus:border-zinc-600"
        />

        <input
          type="password"
          name="password"
          required
          minLength={8}
          placeholder="Password (min 8 characters)"
          className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-white outline-none transition placeholder:text-zinc-600 focus:border-zinc-600"
        />

        <input
          type="password"
          name="confirmPassword"
          required
          minLength={8}
          placeholder="Confirm password"
          className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-white outline-none transition placeholder:text-zinc-600 focus:border-zinc-600"
        />

        {errorMessage && (
          <p className="text-center text-sm text-red-400">{errorMessage}</p>
        )}

        <button
          type="submit"
          className="w-full rounded-xl bg-green-700 py-3 font-medium text-white transition hover:bg-green-600 active:scale-[0.98]"
        >
          Sign up
        </button>

        <p className="text-center text-xs text-zinc-500">
          Already have an account?{" "}
          <Link href="/login" className="text-zinc-300 underline">
            Log in
          </Link>
        </p>
      </form>
    </div>
  );
};

export default SignupPage;
