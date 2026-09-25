"use client";

import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import { UpdateMyTelegramChatId } from "@/app/actions/shared/auth/account";
import { useToast } from "@/app/components/shared/ui/toast";

const AccountForm = ({
  email,
  initialTelegramChatId,
}: {
  email: string;
  initialTelegramChatId: string | null;
}) => {
  const toast = useToast();
  const [chatId, setChatId] = useState(initialTelegramChatId || "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const res = await UpdateMyTelegramChatId(chatId);
      toast(res.message, res.success ? "success" : "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
          Signed in as
        </p>
        <p className="mt-1 text-sm text-white">{email}</p>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
          Telegram notifications
        </p>
        <p className="text-xs text-zinc-500">
          Message your bot, then open{" "}
          <span className="text-zinc-300">
            https://api.telegram.org/bot&lt;token&gt;/getUpdates
          </span>{" "}
          to find your chat id and paste it below. Reminders will be sent
          only to this chat.
        </p>

        <div className="flex gap-2">
          <input
            type="text"
            value={chatId}
            onChange={(e) => setChatId(e.target.value)}
            placeholder="e.g. 123456789"
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-zinc-600"
          />
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex shrink-0 items-center gap-2 rounded-xl bg-green-700 px-4 py-3 text-xs font-medium text-white transition hover:bg-green-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Send size={13} />
            )}
            Save
          </button>
        </div>
      </div>
    </div>
  );
};

export default AccountForm;
