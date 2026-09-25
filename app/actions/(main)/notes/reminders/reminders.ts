"use server";

import { connectDB } from "@/app/db/mongo";
import Info from "@/app/db/schemas/notes/info-schema";
import User from "@/app/db/schemas/auth/user-schema";
import { sendTelegramMessage } from "@/app/lib/shared/telegram/telegram";

const buildNoteMessage = (note: {
  name?: string;
  desc?: string;
  _id: string;
  category: string;
}) => {
  const baseUrl = process.env.APP_URL || "";
  const categoryName = note.category || "Notes";
  const categorySlug = categoryName.toLowerCase().trim().replace(/\s+/g, "-");
  const noteUrl = baseUrl
    ? `${baseUrl}/notes/category/${encodeURIComponent(categorySlug)}?note=${encodeURIComponent(note._id)}`
    : undefined;

  const preview = (note.desc || "").slice(0, 500);

  return [
    `🔔 Reminder`,
    ``,
    note.name || "Untitled note",
    ``,
    preview || "No description.",
    noteUrl ? `\nOpen note:\n${noteUrl}` : "",
  ].join("\n");
};

// Processes reminders across ALL users (this is a system cron, authenticated
// by a server-to-server Bearer secret — see the route handler — not by a
// user session). For every due reminder it resolves the owning user from the
// Note's userId and sends the notification only to that user's own Telegram
// destination. A reminder is never sent anywhere unless its owner has
// configured Telegram, and it is never sent to any other user's chat.
export const ProcessDueReminders = async () => {
  await connectDB();

  const now = new Date();

  const due = await Info.find({
    reminderAt: { $lte: now },
    reminderSent: false,
  })
    .select("userId name desc reminderAt reminderEmailSent category")
    .lean();

  let sent = 0;
  let failed = 0;
  let skippedNoDestination = 0;

  // Batch-load the owning users' Telegram config so we don't do one query
  // per reminder.
  const ownerIds = [...new Set(due.map((note) => String(note.userId)))];
  const owners = await User.find({ _id: { $in: ownerIds } })
    .select("telegramChatId")
    .lean();
  const telegramChatIdByUserId = new Map(
    owners.map((owner) => [String(owner._id), owner.telegramChatId as string | null]),
  );

  for (const note of due) {
    const claimed = await Info.findOneAndUpdate(
      {
        _id: note._id,
        userId: note.userId,
        reminderSent: false,
        reminderAt: { $lte: now },
      },
      { $set: { reminderSent: true } },
      { returnDocument: "after" },
    );

    if (!claimed) continue;

    const chatId = telegramChatIdByUserId.get(String(note.userId));

    if (!chatId) {
      // This user hasn't connected Telegram. There is no other destination
      // to fall back to, and we must never send it to anyone else's chat —
      // so it is simply marked processed and skipped.
      skippedNoDestination++;
      continue;
    }

    try {
      await sendTelegramMessage(
        chatId,
        buildNoteMessage({
          _id: note._id.toString(),
          name: note.name,
          desc: note.desc,
          category: note.category,
        }),
      );

      sent++;
    } catch (error) {
      console.error(`Telegram reminder failed for ${note._id}:`, error);

      // Leave it retryable on the next cron run.
      await Info.findOneAndUpdate(
        { _id: note._id, userId: note.userId },
        { $set: { reminderSent: false } },
      );

      failed++;
    }
  }

  return {
    success: true,
    message: `Processed ${due.length} due reminder${due.length === 1 ? "" : "s"}.`,
    sent,
    failed,
    skippedNoDestination,
  };
};
