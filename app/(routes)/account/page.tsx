import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { GetMyAccount } from "@/app/actions/shared/auth/account";
import AccountForm from "@/app/components/shared/auth/account-form";
import LogoutButton from "@/app/components/shared/auth/logout-button";

const AccountPage = async () => {
  const account = await GetMyAccount();

  return (
    <div className="flex min-h-screen justify-center bg-black px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-1 text-xs text-zinc-500 transition hover:text-zinc-300"
          >
            <ArrowLeft size={14} />
            Back
          </Link>
          <LogoutButton />
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
          <h1 className="mb-5 text-lg font-medium text-white">Account</h1>

          {account.success ? (
            <AccountForm
              email={account.email || ""}
              initialTelegramChatId={account.telegramChatId ?? null}
            />
          ) : (
            <p className="text-sm text-red-400">
              Couldn&apos;t load your account.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default AccountPage;
