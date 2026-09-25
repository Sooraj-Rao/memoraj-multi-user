"use server";

import { connectDB } from "@/app/db/mongo";
import Todo from "@/app/db/schemas/todos/todo-schema";
import User from "@/app/db/schemas/auth/user-schema";
import { getNextRepeatOccurrenceDate } from "@/app/lib/(main)/todos/helpers/repeat";
import { sendTelegramMessage } from "@/app/lib/shared/telegram/telegram";

const buildTodoMessage = (
  todo: {
    title: string;
    description?: string;
    _id: string;
  },
  kind: "reminder" | "repeat",
) => {
  const baseUrl = process.env.APP_URL || "";
  const todoUrl = baseUrl ? `${baseUrl}/todos` : undefined;
  const preview = (todo.description || "").slice(0, 500);

  return [
    kind === "repeat" ? `🔁 Todo Repeat` : `🔔 Todo Reminder`,
    ``,
    todo.title,
    ``,
    preview || "No description.",
    todoUrl ? `\nOpen Todos:\n${todoUrl}` : "",
  ].join("\n");
};

const getTimeInZone = (date: Date | null, timeZone?: string | null) => {
  if (!date || !timeZone) return "09:00";

  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(date);
  } catch {
    return "09:00";
  }
};

// Processes Todo reminders/repeats across ALL users (system cron, Bearer
// secret authenticated). Every due reminder/repeat is resolved to its owning
// Todo's userId, then to that user's own Telegram destination — never a
// shared, global chat id, and never another user's chat.
export const ProcessDueTodoReminders = async () => {
  await connectDB();

  const now = new Date();

  // 1. One-time reminders.
  const dueReminders = await Todo.find({
    "reminder.at": { $lte: now },
    "reminder.sent": false,
    completed: false,
  })
    .select("userId title description reminder")
    .lean();

  // 2. Repeating occurrences due now.
  const dueRepeats = await Todo.find({
    "repeat.nextAt": { $lte: now },
    "repeat.frequency": { $ne: null },
    completed: false,
  })
    .select("userId title description reminder repeat createdAt")
    .lean();

  const ownerIds = [
    ...new Set(
      [...dueReminders, ...dueRepeats].map((todo) => String(todo.userId)),
    ),
  ];
  const owners = await User.find({ _id: { $in: ownerIds } })
    .select("telegramChatId")
    .lean();
  const telegramChatIdByUserId = new Map(
    owners.map((owner) => [String(owner._id), owner.telegramChatId as string | null]),
  );

  let sent = 0;
  let failed = 0;
  let skippedNoDestination = 0;

  for (const todo of dueReminders) {
    const claimed = await Todo.findOneAndUpdate(
      {
        _id: todo._id,
        userId: todo.userId,
        "reminder.sent": false,
        "reminder.at": { $lte: now },
        completed: false,
      },
      { $set: { "reminder.sent": true } },
      { returnDocument: "after" },
    );

    if (!claimed) continue;

    const chatId = telegramChatIdByUserId.get(String(todo.userId));

    if (!chatId) {
      skippedNoDestination++;
      continue;
    }

    try {
      await sendTelegramMessage(
        chatId,
        buildTodoMessage(
          {
            _id: todo._id.toString(),
            title: todo.title,
            description: todo.description,
          },
          "reminder",
        ),
      );
      sent++;
    } catch (error) {
      console.error(`Telegram todo reminder failed for ${todo._id}:`, error);

      await Todo.findOneAndUpdate(
        { _id: todo._id, userId: todo.userId },
        { $set: { "reminder.sent": false } },
      );

      failed++;
    }
  }

  // Repeating occurrences.
  // `repeat.nextAt` is the single persisted occurrence the cron is waiting for.
  // Older repeating Todos may not have it yet, so initialize those once.
  const uninitializedRepeats = await Todo.find({
    "repeat.frequency": { $ne: null },
    "repeat.nextAt": null,
    completed: false,
  })
    .select("userId repeat reminder dueDate createdAt")
    .lean();

  for (const todo of uninitializedRepeats) {
    const repeat = todo.repeat;
    if (!repeat?.frequency) continue;

    const startDate =
      repeat.startDate ||
      (todo.dueDate
        ? new Date(todo.dueDate).toISOString().slice(0, 10)
        : todo.createdAt
          ? new Date(todo.createdAt).toISOString().slice(0, 10)
          : null);

    if (!startDate) continue;

    const nextOccurrence = getNextRepeatOccurrenceDate(
      repeat,
      startDate,
      now,
      getTimeInZone(
        todo.reminder?.at ? new Date(todo.reminder.at) : null,
        repeat.timeZone,
      ),
    );

    if (nextOccurrence) {
      await Todo.findOneAndUpdate(
        {
          _id: todo._id,
          userId: todo.userId,
          "repeat.nextAt": null,
          completed: false,
        },
        { $set: { "repeat.nextAt": nextOccurrence } },
      );
    }
  }

  for (const todo of dueRepeats) {
    const nextAt = todo.repeat?.nextAt ? new Date(todo.repeat.nextAt) : null;

    if (!nextAt) continue;

    // Claim this exact occurrence so two cron requests cannot send it twice.
    const claimed = await Todo.findOneAndUpdate(
      {
        _id: todo._id,
        userId: todo.userId,
        "repeat.nextAt": nextAt,
        completed: false,
      },
      { $set: { "repeat.nextAt": null } },
      { returnDocument: "after" },
    );

    if (!claimed) continue;

    const chatId = telegramChatIdByUserId.get(String(todo.userId));
    const repeat = todo.repeat;
    const startDate =
      repeat?.startDate ||
      (todo.createdAt ? new Date(todo.createdAt).toISOString().slice(0, 10) : null);

    const advanceToNextOccurrence = async () => {
      if (!repeat || !startDate) return;

      const nextOccurrence = getNextRepeatOccurrenceDate(
        repeat,
        startDate,
        nextAt,
        getTimeInZone(
          todo.reminder?.at ? new Date(todo.reminder.at) : null,
          repeat.timeZone,
        ),
      );

      await Todo.findOneAndUpdate(
        { _id: todo._id, userId: todo.userId },
        { $set: { "repeat.nextAt": nextOccurrence } },
      );
    };

    if (!chatId) {
      // No Telegram destination configured for this user — still advance
      // the schedule (nothing to retry, there is nowhere to send it), just
      // don't count it as sent.
      await advanceToNextOccurrence();
      skippedNoDestination++;
      continue;
    }

    try {
      await sendTelegramMessage(
        chatId,
        buildTodoMessage(
          {
            _id: todo._id.toString(),
            title: todo.title,
            description: todo.description,
          },
          "repeat",
        ),
      );

      await advanceToNextOccurrence();

      sent++;
    } catch (error) {
      console.error(`Telegram todo repeat failed for ${todo._id}:`, error);

      // Put the same occurrence back so a later cron run can retry it.
      await Todo.findOneAndUpdate(
        { _id: todo._id, userId: todo.userId },
        { $set: { "repeat.nextAt": nextAt } },
      );

      failed++;
    }
  }

  const processed = dueReminders.length + dueRepeats.length;

  return {
    success: true,
    message: `Processed ${processed} due todo notification${processed === 1 ? "" : "s"}.`,
    sent,
    failed,
    skippedNoDestination,
  };
};
