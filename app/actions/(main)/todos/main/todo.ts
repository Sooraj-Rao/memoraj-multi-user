"use server";

import Todo from "@/app/db/schemas/todos/todo-schema";
import { connectDB } from "@/app/db/mongo";
import { UploadAttachment, type Attachment } from "@/app/actions/(main)/notes/attachments/attachments";
import { getNextRepeatOccurrenceDate } from "@/app/lib/(main)/todos/helpers/repeat";
import { requireCurrentUserId } from "@/app/lib/shared/auth/current-user";
import {
  getDriveClient,
  moveMediaToDeleted,
  moveMediaToSaved,
} from "@/app/lib/(main)/notes/drive/google-drive";

// Reused read-only from the Notes world so attachments stay structurally
// compatible with the existing Google Drive upload system. This is a
// type-only import — it disappears at compile time and does not create any
// runtime dependency on the Notes world, and nothing in Notes was changed.

export type TodoReminder = {
  at?: string | Date | null;
  sent?: boolean;
  emailSent?: boolean;
};

export type TodoRepeat = {
  frequency?: "daily" | "weekly" | "monthly" | "yearly" | null;
  interval?: number;
  dailyTimes?: string[];
  time?: string | null;
  weekdays?: number[];
  dayOfMonth?: number | null;
  month?: number | null;
  monthDay?: number | null;
  endDate?: string | Date | null;
  startDate?: string | null;
  timeZone?: string | null;
  nextAt?: string | Date | null;
};

export type TodoItem = {
  _id: string;
  title: string;
  description?: string;
  category?: string | null;
  dueDate: string | null;
  reminder: TodoReminder | null;
  repeat: TodoRepeat | null;
  attachments: Attachment[];
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type ActionResult<T = undefined> = {
  success: boolean;
  message: string;
  data?: T;
};

type CreateTodoInput = {
  title: string;
  description?: string;
  category?: string | null;
  dueDate?: string | Date | null;
  reminder?: TodoReminder | null;
  repeat?: TodoRepeat | null;
  attachments?: Attachment[];
};

// Only fields the caller actually supplied should change — everything else
// (including `completed`, which has its own actions below) is left alone.
type UpdateTodoInput = Partial<CreateTodoInput>;

const serializeTodo = (doc: unknown): TodoItem => {
  const plain = JSON.parse(JSON.stringify(doc));

  return {
    ...plain,
    category: plain.category ?? null,
    dueDate: plain.dueDate || null,
    reminder: plain.reminder || null,
    repeat: plain.repeat
      ? {
          ...plain.repeat,
          interval: Math.max(1, Number(plain.repeat.interval) || 1),
          dailyTimes: plain.repeat.dailyTimes || [],
          time: plain.repeat.time ?? null,
          weekdays: plain.repeat.weekdays || [],
          dayOfMonth: plain.repeat.dayOfMonth ?? null,
          month: plain.repeat.month ?? null,
          monthDay: plain.repeat.monthDay ?? null,
          endDate: plain.repeat.endDate || null,
          startDate: plain.repeat.startDate || null,
          timeZone: plain.repeat.timeZone || null,
          nextAt: plain.repeat.nextAt || null,
        }
      : null,
    attachments: plain.attachments || [],
    completed: Boolean(plain.completed),
    completedAt: plain.completedAt || null,
  };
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

const buildRepeatForStorage = (
  repeat: TodoRepeat | null | undefined,
  reminderAt?: string | Date | null,
  fallbackStartDate?: string | Date | null,
) => {
  if (!repeat || !repeat.frequency) return null;

  const timeZone = repeat.timeZone || "Asia/Kolkata";
  const startDate =
    repeat.startDate ||
    (typeof fallbackStartDate === "string"
      ? fallbackStartDate.slice(0, 10)
      : fallbackStartDate
        ? new Date(fallbackStartDate).toISOString().slice(0, 10)
        : null) ||
    new Date().toISOString().slice(0, 10);

  // Non-daily repeats use an explicit repeat time. Keep the old reminder-based
  // fallback for existing Todos that predate this field.
  const fallbackTime =
    repeat.time ||
    getTimeInZone(reminderAt ? new Date(reminderAt) : null, timeZone);

  const stored = {
    frequency: repeat.frequency,
    interval: Math.max(1, Number(repeat.interval) || 1),
    dailyTimes: repeat.dailyTimes || [],
    time: fallbackTime,
    weekdays: repeat.weekdays || [],
    dayOfMonth: repeat.dayOfMonth ?? null,
    month: repeat.month ?? null,
    monthDay: repeat.monthDay ?? null,
    endDate: repeat.endDate ? new Date(repeat.endDate) : null,
    startDate,
    timeZone,
    nextAt: null as Date | null,
  };

  stored.nextAt = getNextRepeatOccurrenceDate(
    stored,
    startDate,
    new Date(),
    fallbackTime,
  );

  return stored;
};

export const CreateTodo = async (
  input: CreateTodoInput & { newFiles?: File[] },
): Promise<ActionResult<TodoItem>> => {
  const title = input?.title?.trim();

  if (!title) {
    return {
      success: false,
      message: "Title is required.",
    };
  }

  const uploadedAttachments: Attachment[] = [];
  let userId: string | null = null;

  try {
    userId = await requireCurrentUserId();
    await connectDB();

    // New files are uploaded only after the user submits the Todo.
    for (const file of input.newFiles || []) {
      const formData = new FormData();
      formData.append("file", file);

      const result = await UploadAttachment(formData, "Todos");

      if (!result.success || !result.attachment) {
        throw new Error(result.message || `Failed to upload ${file.name}`);
      }

      uploadedAttachments.push(result.attachment);
    }

    const created = await Todo.create({
      userId,
      title,
      description: input.description?.trim() || undefined,
      category: input.category?.trim() || null,
      dueDate: input.dueDate ? new Date(input.dueDate) : null,
      reminder: input.reminder
        ? {
            at: input.reminder.at ? new Date(input.reminder.at) : null,
            sent: Boolean(input.reminder.sent),
            emailSent: Boolean(input.reminder.emailSent),
          }
        : null,
      repeat: buildRepeatForStorage(
        input.repeat,
        input.reminder?.at,
        input.dueDate,
      ),
      attachments: [...(input.attachments || []), ...uploadedAttachments],
    });

    return {
      success: true,
      message: "Todo created.",
      data: serializeTodo(created),
    };
  } catch (error) {
    console.error("CreateTodo failed:", error);

    if (uploadedAttachments.length > 0 && userId) {
      try {
        const drive = getDriveClient();

        for (const attachment of uploadedAttachments) {
          await moveMediaToDeleted(drive, attachment.fileId, "Todos", userId);
        }
      } catch (cleanupError) {
        console.error(
          "Failed to move newly uploaded Todo attachments to Deleted after create failure:",
          cleanupError,
        );
      }
    }

    return {
      success: false,
      message: "Failed to create todo.",
    };
  }
};

export const GetTodos = async (): Promise<ActionResult<TodoItem[]>> => {
  try {
    const userId = await requireCurrentUserId();
    await connectDB();

    const todos = await Todo.find({ userId }).sort({ createdAt: -1 }).lean();

    return {
      success: true,
      message: "Todos fetched.",
      data: todos.map(serializeTodo),
    };
  } catch (error) {
    console.error("GetTodos failed:", error);
    return {
      success: false,
      message: "Failed to fetch todos.",
      data: [],
    };
  }
};

export const GetTodoById = async (
  id: string,
): Promise<ActionResult<TodoItem>> => {
  if (!id) {
    return {
      success: false,
      message: "Todo not found.",
    };
  }

  try {
    const userId = await requireCurrentUserId();
    await connectDB();

    const todo = await Todo.findOne({ _id: id, userId }).lean();

    if (!todo) {
      return {
        success: false,
        message: "Todo not found.",
      };
    }

    return {
      success: true,
      message: "Todo fetched.",
      data: serializeTodo(todo),
    };
  } catch (error) {
    console.error("GetTodoById failed:", error);
    return {
      success: false,
      message: "Todo not found.",
    };
  }
};

export const UpdateTodo = async (
  id: string,
  updates: UpdateTodoInput & { newFiles?: File[] },
): Promise<ActionResult<TodoItem>> => {
  if (!id) {
    return {
      success: false,
      message: "Todo not found.",
    };
  }

  if (updates && Object.prototype.hasOwnProperty.call(updates, "title")) {
    const title = updates.title?.trim();
    if (!title) {
      return {
        success: false,
        message: "Title is required.",
      };
    }
  }

  const movedAttachments: Attachment[] = [];
  const uploadedAttachments: Attachment[] = [];

  try {
    const userId = await requireCurrentUserId();
    await connectDB();

    const existing = await Todo.findOne({ _id: id, userId })
      .select("attachments")
      .lean();

    if (!existing) {
      return {
        success: false,
        message: "Todo not found.",
      };
    }

    const set: Record<string, unknown> = {};

    if (updates.title !== undefined) set.title = updates.title.trim();
    if (updates.description !== undefined)
      set.description = updates.description?.trim() || undefined;
    if (updates.category !== undefined)
      set.category = updates.category?.trim() || null;
    if (updates.dueDate !== undefined)
      set.dueDate = updates.dueDate ? new Date(updates.dueDate) : null;
    if (updates.reminder !== undefined)
      set.reminder = updates.reminder
        ? {
            at: updates.reminder.at ? new Date(updates.reminder.at) : null,
            sent: Boolean(updates.reminder.sent),
            emailSent: Boolean(updates.reminder.emailSent),
          }
        : null;
    if (updates.repeat !== undefined)
      set.repeat = buildRepeatForStorage(
        updates.repeat,
        updates.reminder?.at,
        updates.dueDate,
      );

    const nextAttachments =
      updates.attachments !== undefined
        ? updates.attachments || []
        : ((existing.attachments || []) as Attachment[]);

    if (updates.attachments !== undefined) {
      const nextIds = new Set(
        nextAttachments.map((attachment) => attachment.fileId),
      );

      movedAttachments.push(
        ...((existing.attachments || []) as Attachment[]).filter(
          (attachment) => !nextIds.has(attachment.fileId),
        ),
      );

      set.attachments = nextAttachments;
    }

    const drive =
      movedAttachments.length > 0 || (updates.newFiles || []).length > 0
        ? getDriveClient()
        : null;

    try {
      if (drive) {
        for (const attachment of movedAttachments) {
          await moveMediaToDeleted(drive, attachment.fileId, "Todos", userId);
        }
      }

      // New files only reach Drive when the user actually submits the Todo.
      for (const file of updates.newFiles || []) {
        const formData = new FormData();
        formData.append("file", file);

        const result = await UploadAttachment(formData, "Todos");

        if (!result.success || !result.attachment) {
          throw new Error(result.message || `Failed to upload ${file.name}`);
        }

        uploadedAttachments.push(result.attachment);
      }

      if (uploadedAttachments.length > 0) {
        set.attachments = [...nextAttachments, ...uploadedAttachments];
      }

      const updated = await Todo.findOneAndUpdate(
        { _id: id, userId },
        { $set: set },
        { returnDocument: "after" },
      ).lean();

      if (!updated) {
        throw new Error("Todo not found.");
      }

      return {
        success: true,
        message: "Todo updated.",
        data: serializeTodo(updated),
      };
    } catch (updateError) {
      if (drive && uploadedAttachments.length > 0) {
        for (const attachment of uploadedAttachments) {
          try {
            await moveMediaToDeleted(drive, attachment.fileId, "Todos", userId);
          } catch (cleanupError) {
            console.error(
              "Failed to move newly uploaded Todo attachment to Deleted after update failure:",
              cleanupError,
            );
          }
        }
      }

      if (drive && movedAttachments.length > 0) {
        for (const attachment of movedAttachments) {
          try {
            await moveMediaToSaved(drive, attachment.fileId, "Todos", userId);
          } catch (rollbackError) {
            console.error(
              "Failed to restore removed Todo attachment after update failure:",
              rollbackError,
            );
          }
        }
      }

      throw updateError;
    }
  } catch (error) {
    console.error("UpdateTodo failed:", error);
    return {
      success: false,
      message: "Failed to update todo.",
    };
  }
};

export const DeleteTodo = async (id: string): Promise<ActionResult> => {
  if (!id) {
    return {
      success: false,
      message: "Todo not found.",
    };
  }

  try {
    const userId = await requireCurrentUserId();
    await connectDB();

    const todo = await Todo.findOne({ _id: id, userId })
      .select("attachments")
      .lean();

    if (!todo) {
      return {
        success: false,
        message: "Todo not found.",
      };
    }

    const attachments = todo.attachments || [];

    if (attachments.length > 0) {
      const drive = getDriveClient();

      for (const attachment of attachments) {
        await moveMediaToDeleted(drive, attachment.fileId, "Todos", userId);
      }
    }

    await Todo.findOneAndDelete({ _id: id, userId });

    return {
      success: true,
      message: "Todo deleted.",
    };
  } catch (error) {
    console.error("DeleteTodo failed:", error);
    return {
      success: false,
      message: "Failed to delete todo.",
    };
  }
};

// Sets completion to an explicit value.
export const CompleteTodo = async (
  id: string,
  completed: boolean,
): Promise<ActionResult<TodoItem>> => {
  if (!id) {
    return {
      success: false,
      message: "Todo not found.",
    };
  }

  try {
    const userId = await requireCurrentUserId();
    await connectDB();

    const updated = await Todo.findOneAndUpdate(
      { _id: id, userId },
      {
        $set: {
          completed: Boolean(completed),
          completedAt: completed ? new Date() : null,
        },
      },
      { returnDocument: "after" },
    ).lean();

    if (!updated) {
      return {
        success: false,
        message: "Todo not found.",
      };
    }

    return {
      success: true,
      message: completed ? "Todo completed." : "Todo marked incomplete.",
      data: serializeTodo(updated),
    };
  } catch (error) {
    console.error("CompleteTodo failed:", error);
    return {
      success: false,
      message: "Failed to update todo.",
    };
  }
};

// Flips whatever the current completion state is, in one round trip.
export const ToggleTodoCompletion = async (
  id: string,
): Promise<ActionResult<TodoItem>> => {
  if (!id) {
    return {
      success: false,
      message: "Todo not found.",
    };
  }

  try {
    const userId = await requireCurrentUserId();
    await connectDB();

    const existing = await Todo.findOne({ _id: id, userId })
      .select("completed")
      .lean();

    if (!existing) {
      return {
        success: false,
        message: "Todo not found.",
      };
    }

    const nextCompleted = !(existing as { completed?: boolean }).completed;

    const updated = await Todo.findOneAndUpdate(
      { _id: id, userId },
      {
        $set: {
          completed: nextCompleted,
          completedAt: nextCompleted ? new Date() : null,
        },
      },
      { returnDocument: "after" },
    ).lean();

    return {
      success: true,
      message: "Todo updated.",
      data: serializeTodo(updated),
    };
  } catch (error) {
    console.error("ToggleTodoCompletion failed:", error);
    return {
      success: false,
      message: "Failed to update todo.",
    };
  }
};
