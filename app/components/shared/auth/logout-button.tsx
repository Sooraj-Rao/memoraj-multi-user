"use client";

import { LogOut } from "lucide-react";
import { LogoutAction } from "@/app/actions/shared/auth/auth";
import { resetClientCaches } from "@/app/components/(main)/notes/settings/settings";

const LogoutButton = ({
  className,
  iconOnly,
}: {
  className?: string;
  iconOnly?: boolean;
}) => {
  const handleLogout = async () => {
    resetClientCaches();
    await LogoutAction();
    // Server actions with redirect() do a client transition, not a full
    // document reload. A hard navigation guarantees every module-level
    // in-memory cache in the app is wiped before the next user logs in on
    // this same browser.
    window.location.href = "/login";
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      className={
        className ||
        "flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800"
      }
    >
      <LogOut size={14} />
      {!iconOnly && "Log out"}
    </button>
  );
};

export default LogoutButton;
