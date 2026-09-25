"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  X,
  Save,
  Paperclip,
  Loader2,
  FileText,
  Bell,
  Folder,
  Plus,
  Trash2,
  CalendarDays,
  Clock3,
  Check,
  Repeat,
  Download,
  Pencil,
} from "lucide-react";

import { type Attachment } from "@/app/actions/(main)/notes/attachments/attachments";
import { useToast } from "@/app/components/shared/ui/toast";
import { getCategoryAccent } from "@/app/lib/(main)/notes/colors/accent-color";
import { formatFileSize } from "@/app/lib/(main)/notes/helpers/format-file-size";

import { useTodosData } from "@/app/context/todos-data-context";
import {
  type TodoItem,
  type TodoRepeat,
} from "@/app/actions/(main)/todos/main/todo";
import TodoFormSection from "./todo-form-section";
import {
  combineDateAndTimeToISO,
  toDateInputValue,
  toTimeInputValue,
  todayDateInputValue,
} from "@/app/lib/(main)/todos/helpers/date-input";
import {
  getRepeatNextOccurrences,
  WEEKDAYS,
} from "@/app/lib/(main)/todos/helpers/repeat";

type RepeatFrequency = NonNullable<TodoRepeat["frequency"]>;

const REPEAT_OPTIONS: {
  value: RepeatFrequency;
  label: string;
  unit: string;
  unitPlural: string;
}[] = [
  { value: "daily", label: "Daily", unit: "day", unitPlural: "days" },
  { value: "weekly", label: "Weekly", unit: "week", unitPlural: "weeks" },
  { value: "monthly", label: "Monthly", unit: "month", unitPlural: "months" },
  { value: "yearly", label: "Yearly", unit: "year", unitPlural: "years" },
];

type FormState = {
  title: string;
  description: string;
  category: string;
  dueDate: string;
  reminderDate: string;
  reminderTime: string;
  repeatEnabled: boolean;
  repeatFrequency: RepeatFrequency;
  repeatInterval: number;
  repeatDailyTimes: string[];
  repeatTime: string;
  repeatWeekdays: number[];
  repeatDayOfMonth: number;
  repeatMonth: number;
  repeatMonthDay: number;
  repeatEndDate: string;
  repeatStartDate: string;
  attachments: Attachment[];
};

// Computed once, up front, from whichever Todo (if any) we're editing --
// used as a lazy useState initializer so the very first render already has
// the right values. No effect, no fetch, no "Untitled" flash while an
// existing Todo's data loads in.
const buildInitialState = (todo: TodoItem | null): FormState => {
  if (!todo) {
    return {
      title: "",
      description: "",
      category: "",
      dueDate: "",
      reminderDate: "",
      reminderTime: "",
      repeatEnabled: false,
      repeatFrequency: "daily",
      repeatInterval: 1,
      repeatDailyTimes: ["09:00"],
      repeatTime: "09:00",
      repeatWeekdays: [new Date().getDay()],
      repeatDayOfMonth: new Date().getDate(),
      repeatMonth: new Date().getMonth() + 1,
      repeatMonthDay: new Date().getDate(),
      repeatEndDate: "",
      repeatStartDate: todayDateInputValue(),
      attachments: [],
    };
  }

  return {
    title: todo.title,
    description: todo.description || "",
    category: todo.category || "",
    dueDate: todo.dueDate ? toDateInputValue(todo.dueDate) : "",
    reminderDate:
      todo.reminder?.at && !todo.reminder.sent
        ? toDateInputValue(todo.reminder.at)
        : "",
    reminderTime:
      todo.reminder?.at && !todo.reminder.sent
        ? toTimeInputValue(todo.reminder.at)
        : "",
    repeatEnabled: Boolean(todo.repeat?.frequency),
    repeatFrequency: todo.repeat?.frequency || "daily",
    repeatInterval: todo.repeat?.interval || 1,
    repeatDailyTimes: todo.repeat?.dailyTimes?.length
      ? todo.repeat.dailyTimes
      : ["09:00"],
    repeatTime: todo.repeat?.time || "09:00",
    repeatWeekdays: todo.repeat?.weekdays?.length
      ? todo.repeat.weekdays
      : [new Date(todo.dueDate || Date.now()).getDay()],
    repeatDayOfMonth:
      todo.repeat?.dayOfMonth || new Date(todo.dueDate || Date.now()).getDate(),
    repeatMonth:
      todo.repeat?.month || new Date(todo.dueDate || Date.now()).getMonth() + 1,
    repeatMonthDay:
      todo.repeat?.monthDay || new Date(todo.dueDate || Date.now()).getDate(),
    repeatEndDate: todo.repeat?.endDate
      ? toDateInputValue(todo.repeat.endDate)
      : "",
    repeatStartDate: todo.repeat?.startDate
      ? toDateInputValue(todo.repeat.startDate)
      : todayDateInputValue(),
    attachments: todo.attachments || [],
  };
};

const formatFriendlyDate = (dateInput: string) => {
  if (!dateInput) return "";

  const date = new Date(`${dateInput}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateInput;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (date.getTime() === today.getTime()) return "Today";
  if (date.getTime() === tomorrow.getTime()) return "Tomorrow";

  const sameYear = date.getFullYear() === today.getFullYear();

  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
};

const formatFriendlyDateTime = (dateInput: string, timeInput?: string) => {
  const dateLabel = formatFriendlyDate(dateInput);
  if (!dateLabel) return "";
  if (!timeInput) return dateLabel;

  const [hours, minutes] = timeInput.split(":").map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) {
    return dateLabel;
  }

  const timeLabel = new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(
    "en-US",
    { hour: "numeric", minute: "2-digit" },
  );

  return `${dateLabel} at ${timeLabel}`;
};

const formatRelativeDateTime = (
  value: string,
  options: { dateOnly?: boolean } = {},
) => {
  if (!value) return "";

  const date = options.dateOnly
    ? new Date(`${value}T00:00:00`)
    : new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();

  if (options.dateOnly) {
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);

    const target = new Date(date);
    target.setHours(0, 0, 0, 0);

    const diffDays = Math.round(
      (target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000),
    );

    if (diffDays === 0) return "Due today";
    if (diffDays === 1) return "1 day to go";
    if (diffDays > 1) return `${diffDays} days to go`;
    if (diffDays === -1) return "1 day ago";

    return `${Math.abs(diffDays)} days ago`;
  }

  const diffMs = date.getTime() - now.getTime();
  const diffMinutes = Math.round(diffMs / (60 * 1000));

  if (diffMinutes === 0) return "Due now";
  if (diffMinutes > 0) {
    if (diffMinutes < 60) {
      return `${diffMinutes} ${diffMinutes === 1 ? "minute" : "minutes"} to go`;
    }

    const diffHours = Math.round(diffMinutes / 60);
    if (diffHours < 24) {
      return `${diffHours} ${diffHours === 1 ? "hour" : "hours"} to go`;
    }

    const diffDays = Math.round(diffHours / 24);
    return `${diffDays} ${diffDays === 1 ? "day" : "days"} to go`;
  }

  const agoMinutes = Math.abs(diffMinutes);
  if (agoMinutes < 60) {
    return `${agoMinutes} ${agoMinutes === 1 ? "minute" : "minutes"} ago`;
  }

  const agoHours = Math.round(agoMinutes / 60);
  if (agoHours < 24) {
    return `${agoHours} ${agoHours === 1 ? "hour" : "hours"} ago`;
  }

  const agoDays = Math.round(agoHours / 24);
  return `${agoDays} ${agoDays === 1 ? "day" : "days"} ago`;
};

const formatRelativeReminder = (dateInput: string, timeInput?: string) => {
  if (!dateInput) return "";

  const timestamp = timeInput
    ? combineDateAndTimeToISO(dateInput, timeInput)
    : `${dateInput}T00:00:00`;

  if (!timestamp) return "";

  return formatRelativeDateTime(timestamp);
};

const TodoForm = () => {
  const {
    editingTodo,
    closeTodoModal,
    createTodo,
    updateTodo,
    deleteTodo,
    todos,
  } = useTodosData();
  const toast = useToast();
  const isUpdate = Boolean(editingTodo);

  const [form, setForm] = useState<FormState>(() =>
    buildInitialState(editingTodo),
  );

  const [viewMode, setViewMode] = useState(() => Boolean(editingTodo));
  const [relativeDates, setRelativeDates] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<
    { id: string; file: File }[]
  >([]);
  const initialFormRef = useRef<FormState>(buildInitialState(editingTodo));

  const hasUnsavedChanges = () =>
    JSON.stringify(form) !== JSON.stringify(initialFormRef.current) ||
    pendingFiles.length > 0;

  // Protect the user only while actually editing/adding. View mode is read-only
  // and should close or navigate without any warning.
  useEffect(() => {
    if (viewMode || !hasUnsavedChanges()) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [form, viewMode, pendingFiles]);

  const handleClose = () => {
    if (viewMode || !hasUnsavedChanges()) {
      closeTodoModal();
      return;
    }

    const discard = window.confirm(
      "You have unsaved changes. Are you sure you want to close?",
    );

    if (discard) {
      closeTodoModal();
    }
  };
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [openSection, setOpenSection] = useState<
    | "description"
    | "category"
    | "due"
    | "reminder"
    | "repeat"
    | "attachments"
    | null
  >(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const today = useMemo(() => todayDateInputValue(), []);

  const accent = form.category.trim()
    ? getCategoryAccent(form.category)
    : {
        text: "text-violet-400",
        soft: "bg-violet-500/10",
        softBorder: "border-violet-500/25",
        solid: "bg-violet-800",
        solidText: "text-white",
        ring: "focus:ring-violet-500/40",
      };

  const existingCategories = useMemo(() => {
    const set = new Set<string>();
    todos.forEach((t) => {
      if (t.category) set.add(t.category);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [todos]);

  const toggleSection = (section: NonNullable<typeof openSection>) => {
    setOpenSection((current) => (current === section ? null : section));
  };

  const handleFilesSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const selected = Array.from(files).map((file) => ({
      id: `pending-${crypto.randomUUID()}`,
      file,
    }));

    setPendingFiles((prev) => [...prev, ...selected]);
    e.target.value = "";
  };

  const removeAttachment = (fileId: string) => {
    if (fileId.startsWith("pending-")) {
      setPendingFiles((prev) => prev.filter((item) => item.id !== fileId));
      return;
    }

    setForm((prev) => ({
      ...prev,
      attachments: prev.attachments.filter((a) => a.fileId !== fileId),
    }));
  };

  const handleSubmit = async () => {
    if (loading) return;

    const title = form.title.trim();

    if (!title) {
      toast("Give your todo a title", "alert");
      return;
    }

    if (form.reminderDate && !form.reminderTime) {
      toast("Choose a reminder time", "alert");
      return;
    }

    if (
      form.repeatEnabled &&
      form.repeatFrequency === "weekly" &&
      form.repeatWeekdays.length === 0
    ) {
      toast("Choose at least one weekday", "alert");
      return;
    }

    if (
      form.repeatEnabled &&
      form.repeatFrequency === "daily" &&
      form.repeatInterval === 1 &&
      form.repeatDailyTimes.length === 0
    ) {
      toast("Choose at least one daily time", "alert");
      return;
    }

    setLoading(true);

    try {
      const payload = {
        title,
        description: form.description.trim() || undefined,
        category: form.category.trim() || null,
        dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
        reminder: form.reminderDate
          ? {
              at: combineDateAndTimeToISO(form.reminderDate, form.reminderTime),
              sent: false,
              emailSent: false,
            }
          : null,
        repeat: form.repeatEnabled
          ? {
              frequency: form.repeatFrequency,
              interval: Math.max(1, Number(form.repeatInterval) || 1),
              dailyTimes:
                form.repeatFrequency === "daily" && form.repeatInterval === 1
                  ? form.repeatDailyTimes
                  : [],
              time:
                form.repeatFrequency === "daily"
                  ? null
                  : form.repeatTime || "09:00",
              weekdays:
                form.repeatFrequency === "weekly" ? form.repeatWeekdays : [],
              dayOfMonth:
                form.repeatFrequency === "monthly"
                  ? form.repeatDayOfMonth
                  : null,
              month:
                form.repeatFrequency === "yearly" ? form.repeatMonth : null,
              monthDay:
                form.repeatFrequency === "yearly" ? form.repeatMonthDay : null,
              endDate: form.repeatEndDate
                ? new Date(form.repeatEndDate).toISOString()
                : null,
              startDate: form.repeatStartDate || today,
              timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            }
          : null,
        attachments: form.attachments,
        newFiles: pendingFiles.map((item) => item.file),
      };

      const res = editingTodo
        ? await updateTodo(editingTodo._id, payload)
        : await createTodo(payload);

      toast(res.message, res.success ? "success" : "error");

      if (res.success) {
        closeTodoModal();
      }
    } catch (error) {
      console.error("Failed to save todo:", error);
      toast("Something went wrong while saving", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!editingTodo) return;

    setDeleting(true);

    try {
      const res = await deleteTodo(editingTodo._id);
      toast(res.message, res.success ? "success" : "error");

      if (res.success) {
        closeTodoModal();
      }
    } finally {
      setDeleting(false);
      setConfirmingDelete(false);
    }
  };

  const descriptionSummary = form.description
    ? form.description.slice(0, 40) + (form.description.length > 40 ? "…" : "")
    : "Add details";

  const categorySummary = form.category || "No category";

  const dueSummary = form.dueDate
    ? relativeDates
      ? formatRelativeDateTime(form.dueDate, { dateOnly: true })
      : formatFriendlyDate(form.dueDate)
    : "No due date";

  const reminderSummary = form.reminderDate
    ? relativeDates
      ? formatRelativeReminder(form.reminderDate, form.reminderTime)
      : formatFriendlyDateTime(form.reminderDate, form.reminderTime)
    : "No reminder";

  const repeatSummary = (() => {
    if (!form.repeatEnabled) return "Doesn't repeat";

    if (form.repeatFrequency === "daily") {
      if (form.repeatInterval > 1) {
        return `Every ${form.repeatInterval} days`;
      }
      return form.repeatDailyTimes.length === 1
        ? `Daily at ${form.repeatDailyTimes[0]}`
        : `Daily · ${form.repeatDailyTimes.length} times`;
    }

    if (form.repeatFrequency === "weekly") {
      const days = WEEKDAYS.filter((day) =>
        form.repeatWeekdays.includes(day.value),
      )
        .map((day) => day.label)
        .join(", ");
      return form.repeatInterval > 1
        ? `Every ${form.repeatInterval} weeks${days ? ` · ${days}` : ""} · ${form.repeatTime}`
        : `Weekly${days ? ` · ${days}` : ""} · ${form.repeatTime}`;
    }

    if (form.repeatFrequency === "monthly") {
      return form.repeatInterval > 1
        ? `Every ${form.repeatInterval} months · day ${form.repeatDayOfMonth} · ${form.repeatTime}`
        : `Monthly · day ${form.repeatDayOfMonth} · ${form.repeatTime}`;
    }

    return form.repeatInterval > 1
      ? `Every ${form.repeatInterval} years · ${form.repeatMonth}/${form.repeatMonthDay} · ${form.repeatTime}`
      : `Yearly · ${form.repeatMonth}/${form.repeatMonthDay} · ${form.repeatTime}`;
  })();

  const repeatConfig = {
    frequency: form.repeatFrequency,
    interval: form.repeatInterval,
    dailyTimes: form.repeatDailyTimes,
    time: form.repeatTime,
    weekdays: form.repeatWeekdays,
    dayOfMonth: form.repeatDayOfMonth,
    month: form.repeatMonth,
    monthDay: form.repeatMonthDay,
    endDate: form.repeatEndDate || null,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };

  // View mode starts from the scheduler's persisted nextAt so the displayed
  // first occurrence exactly matches what cron is waiting for. Edit mode
  // calculates from the current form values so changing the repeat time
  // immediately updates the preview.
  const repeatPreviewOccurrences = (() => {
    if (!form.repeatEnabled) return [];

    if (viewMode && editingTodo?.repeat?.nextAt) {
      const first = new Date(editingTodo.repeat.nextAt);
      if (Number.isNaN(first.getTime())) return [];

      return [
        first,
        ...getRepeatNextOccurrences(
          repeatConfig,
          form.repeatStartDate || today,
          first,
          2,
        ),
      ];
    }

    return getRepeatNextOccurrences(
      repeatConfig,
      form.repeatStartDate || today,
      new Date(),
      3,
    );
  })();

  const formatRepeatOccurrence = (value: Date) => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const occurrenceStart = new Date(value);
    occurrenceStart.setHours(0, 0, 0, 0);

    const dayDifference = Math.round(
      (occurrenceStart.getTime() - todayStart.getTime()) /
        (24 * 60 * 60 * 1000),
    );

    if (relativeDates) {
      return formatRelativeDateTime(value.toISOString());
    }

    const dateLabel =
      dayDifference === 0
        ? "Today"
        : dayDifference === 1
          ? "Tomorrow"
          : value.toLocaleDateString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
              ...(value.getFullYear() !== todayStart.getFullYear()
                ? { year: "numeric" }
                : {}),
            });

    const timeLabel = value.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });

    return `${dateLabel} · ${timeLabel}`;
  };

  const attachmentCount = form.attachments.length + pendingFiles.length;

  const attachmentSummary =
    attachmentCount > 0
      ? `${attachmentCount} ${
          attachmentCount === 1 ? "attachment" : "attachments"
        }`
      : "Add files";

  const dueDateClass = (() => {
    if (!form.dueDate) return "due-date";

    const due = new Date(`${form.dueDate}T00:00:00`);
    const todayDate = new Date();
    todayDate.setHours(0, 0, 0, 0);

    const diffDays = Math.round(
      (due.getTime() - todayDate.getTime()) / (24 * 60 * 60 * 1000),
    );

    if (diffDays < 0) return "due-date-overdue";
    if (diffDays <= 7) return "due-date-sooner";

    return "due-date";
  })();
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-zinc-950 sm:h-auto sm:max-h-[92dvh] sm:max-w-xl sm:rounded-3xl sm:border sm:border-zinc-800 sm:shadow-2xl">
        <div className={`h-1 w-full shrink-0 ${accent.solid}`} />

        {/* Header */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-zinc-900 px-4 sm:px-5">
          <div>
            <p className="text-sm font-medium text-zinc-200">
              {viewMode ? "View todo" : isUpdate ? "Edit todo" : "New todo"}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {isUpdate && (
              <button
                type="button"
                onClick={() => setViewMode((current) => !current)}
                aria-label={viewMode ? "Edit todo" : "View todo"}
                className={`flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition ${
                  viewMode
                    ? "text-violet-300 hover:bg-violet-500/10"
                    : "text-zinc-400 hover:bg-zinc-900 hover:text-white"
                }`}
              >
                <Pencil size={14} />
                {viewMode ? "Edit" : "View"}
              </button>
            )}

            <button
              type="button"
              onClick={() => setRelativeDates((current) => !current)}
              aria-label={
                relativeDates ? "Show calendar dates" : "Show relative dates"
              }
              title={
                relativeDates ? "Show calendar dates" : "Show relative dates"
              }
              className={`rounded-xl px-3 py-2 text-xs flex items-center gap-x-2 font-medium transition ${
                relativeDates
                  ? "bg-violet-500/10 text-violet-300"
                  : "text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200"
              }`}
            >
              <CalendarDays size={12} />
              {relativeDates ? "Relative" : "Dates"}
            </button>

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close"
              className="flex h-10 w-10 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-900 hover:text-white active:scale-95"
            >
              <X size={20} />
            </button>
          </div>
        </header>

        {/* Main */}
        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto w-full max-w-2xl px-5 pt-7 pb-8 sm:px-7 sm:pt-8">
            {viewMode ? (
              <div className="space-y-7">
                {/* Todo identity */}
                <section>
                  {form.category && (
                    <div className="mb-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium capitalize ${accent.soft} ${accent.text}`}
                      >
                        {form.category}
                      </span>
                    </div>
                  )}

                  <h1 className="text-2xl font-semibold leading-tight tracking-tight text-white sm:text-3xl">
                    {form.title || "Untitled todo"}
                  </h1>

                  {form.description && (
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-zinc-400">
                      {form.description}
                    </p>
                  )}
                </section>

                {/* Todo information */}
                {(form.dueDate || form.reminderDate || form.repeatEnabled) && (
                  <section className="overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/40">
                    {form.dueDate && (
                      <div className="flex items-center gap-3 border-b border-zinc-800/70 px-4 py-3.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-400">
                          <CalendarDays size={16} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-600">
                            Due
                          </p>
                          <p
                            className={`mt-0.5 text-sm font-medium ${dueDateClass}`}
                          >
                            {relativeDates
                              ? formatRelativeDateTime(form.dueDate, {
                                  dateOnly: true,
                                })
                              : formatFriendlyDate(form.dueDate)}
                          </p>
                        </div>
                      </div>
                    )}

                    {form.reminderDate && (
                      <div className="flex items-center gap-3 border-b border-zinc-800/70 px-4 py-3.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-400">
                          <Bell size={16} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-600">
                            Reminder
                          </p>
                          <p className="mt-0.5 text-sm text-animation font-medium text-zinc-300">
                            {reminderSummary}
                          </p>
                        </div>
                      </div>
                    )}

                    {form.repeatEnabled && (
                      <div className="flex items-start gap-3 px-4 py-3.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-400">
                          <Repeat size={16} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-600">
                            Repeat
                          </p>
                          <p className="mt-0.5 text-sm font-medium capitalize text-zinc-300">
                            {form.repeatFrequency}
                            {form.repeatInterval > 1
                              ? ` · every ${form.repeatInterval}`
                              : ""}
                          </p>
                          <p className="mt-1 text-xs text-zinc-500">
                            {form.repeatFrequency === "weekly" &&
                              WEEKDAYS.filter((day) =>
                                form.repeatWeekdays.includes(day.value),
                              )
                                .map((day) => day.label)
                                .join(", ")}

                            {form.repeatFrequency === "monthly" &&
                              `Day ${form.repeatDayOfMonth}`}

                            {form.repeatFrequency === "yearly" &&
                              `${form.repeatMonth}/${form.repeatMonthDay}`}

                            {form.repeatFrequency === "daily" &&
                              `Daily at ${new Date(
                                `2000-01-01T${form.repeatDailyTimes[0] || "09:00"}`,
                              ).toLocaleTimeString("en-US", {
                                hour: "numeric",
                                minute: "2-digit",
                              })}`}

                            {form.repeatFrequency !== "daily" &&
                              ` at ${new Date(
                                `2000-01-01T${form.repeatTime || "09:00"}`,
                              ).toLocaleTimeString("en-US", {
                                hour: "numeric",
                                minute: "2-digit",
                              })}`}
                          </p>

                          {repeatPreviewOccurrences.length > 0 && (
                            <p className="mt-2 text-xs text-animation2">
                              Next:{" "}
                              {formatRepeatOccurrence(
                                repeatPreviewOccurrences[0],
                              )}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </section>
                )}

                {/* Attachments */}
                {form.attachments.length > 0 && (
                  <section>
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-xs font-medium text-zinc-400">
                        Attachments
                      </h2>
                      <span className="text-[11px] text-zinc-600">
                        {form.attachments.length}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {form.attachments.map((attachment) => {
                        const downloadUrl = `/api/notes/attachments/${
                          attachment.fileId
                        }?name=${encodeURIComponent(
                          attachment.fileName,
                        )}&type=${encodeURIComponent(
                          attachment.mimeType || "application/octet-stream",
                        )}`;

                        return (
                          <a
                            key={attachment.fileId}
                            href={downloadUrl}
                            className="group flex items-center gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 px-3.5 py-3 transition hover:border-zinc-700 hover:bg-zinc-900 active:scale-[0.99]"
                          >
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-400">
                              <FileText size={17} />
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-zinc-300">
                                {attachment.fileName}
                              </p>
                              {attachment.size ? (
                                <p className="mt-0.5 text-[11px] text-zinc-600">
                                  {formatFileSize(attachment.size)}
                                </p>
                              ) : null}
                            </div>

                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-zinc-600 transition group-hover:bg-zinc-800 group-hover:text-zinc-300">
                              <Download size={15} />
                            </div>
                          </a>
                        );
                      })}
                    </div>
                  </section>
                )}

                {!form.description &&
                  !form.dueDate &&
                  !form.reminderDate &&
                  !form.repeatEnabled &&
                  form.attachments.length === 0 && (
                    <div className="rounded-2xl  border-dashed border-zinc-800 px-5 py-8 text-center">
                      <p className="text-sm text-zinc-600">
                        No additional details
                      </p>
                    </div>
                  )}
              </div>
            ) : (
              <>
                {/* Title -- the only required field, so it comes first and plain */}
                <div className="mb-2">
                  <input
                    type="text"
                    autoFocus={!isUpdate}
                    placeholder="What do you need to do?"
                    value={form.title}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, title: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSubmit();
                      }
                    }}
                    className="w-full bg-transparent text-2xl leading-tight font-semibold tracking-tight text-white outline-none placeholder:text-zinc-700 sm:text-3xl"
                  />
                  <div
                    className={`mt-3 h-0.5 w-12 rounded-full ${accent.solid}`}
                  />
                </div>

                {/* Description stays direct -- not a collapsible section */}
                <div className="mt-5">
                  <textarea
                    rows={4}
                    placeholder="Add more detail (optional)"
                    value={form.description}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    className="w-full resize-none rounded-2xl border border-zinc-900 bg-zinc-950 px-3.5 py-3 text-sm text-white outline-none transition-colors placeholder:text-zinc-600 focus:border-zinc-700 focus:bg-zinc-950"
                  />
                </div>

                {/* Optional metadata stays tucked into collapsible sections */}
                <div className="mt-4 overflow-hidden rounded-2xl border border-zinc-900 bg-zinc-950 shadow-[0_8px_30px_rgba(0,0,0,0.12)]">
                  
                    {/* Category */}
                     <TodoFormSection
                    icon={<Folder size={17} />}
                    title="Category"
                    summary={categorySummary}
                    accent="emerald"
                    open={openSection === "category"}
                    onToggle={() => toggleSection("category")}
                  >
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        placeholder="Type a category (optional)"
                        value={form.category}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            category: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900/50 px-3.5 py-3 text-sm text-white outline-none transition-colors placeholder:text-zinc-600 focus:border-zinc-600"
                      />

                      {existingCategories.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {existingCategories.map((cat) => {
                            const catAccent = getCategoryAccent(cat);
                            const active = form.category === cat;

                            return (
                              <button
                                key={cat}
                                type="button"
                                onClick={() =>
                                  setForm((prev) => ({
                                    ...prev,
                                    category: active ? "" : cat,
                                  }))
                                }
                                className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium capitalize transition active:scale-95 ${
                                  active
                                    ? `${catAccent.solid} ${catAccent.solidText} border-transparent`
                                    : `${catAccent.soft} ${catAccent.softBorder} ${catAccent.text}`
                                }`}
                              >
                                {active && <Check size={12} />}
                                {cat}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </TodoFormSection>

                    {/* Due date */}
                  <TodoFormSection
                    icon={<CalendarDays size={17} />}
                    title="Due date"
                    summary={dueSummary}
                    accent="amber"
                    open={openSection === "due"}
                    onToggle={() => toggleSection("due")}
                  >
                    <div className="flex items-center gap-2">
                      <label className="group relative flex min-h-14 flex-1 items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 px-3 transition focus-within:border-zinc-700 focus-within:bg-zinc-900">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-zinc-500">
                          <CalendarDays size={15} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[10px] tracking-wider text-zinc-600 uppercase">
                            Date
                          </span>
                          <input
                            type="date"
                            value={form.dueDate}
                            onChange={(e) =>
                              setForm((prev) => ({
                                ...prev,
                                dueDate: e.target.value,
                              }))
                            }
                            className="mt-0.5 block w-full bg-transparent text-sm text-white outline-none [color-scheme:dark]"
                          />
                        </span>
                      </label>

                      {form.dueDate && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({ ...prev, dueDate: "" }))
                          }
                          className="shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-zinc-500 transition hover:bg-zinc-800 hover:text-white"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </TodoFormSection>

                 

                  {/* Reminder -- persisted only; no scheduling/notifications yet */}
                  <TodoFormSection
                    icon={<Bell size={17} />}
                    title="Reminder"
                    summary={reminderSummary}
                    accent="orange"
                    open={openSection === "reminder"}
                    onToggle={() => toggleSection("reminder")}
                  >
                    <div className="space-y-3">
                      <div className="grid grid-cols-[1fr_0.8fr] gap-2">
                        <label className="group relative flex min-h-14 items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 px-3 transition focus-within:border-zinc-700 focus-within:bg-zinc-900">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-zinc-500">
                            <CalendarDays size={15} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[10px] tracking-wider text-zinc-600 uppercase">
                              Date
                            </span>
                            <input
                              type="date"
                              value={form.reminderDate}
                              min={today}
                              onChange={(e) =>
                                setForm((prev) => ({
                                  ...prev,
                                  reminderDate: e.target.value,
                                }))
                              }
                              className="mt-0.5 block w-full bg-transparent text-sm text-white outline-none [color-scheme:dark]"
                            />
                          </span>
                        </label>

                        <label
                          className={`group relative flex min-h-14 items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 px-3 transition ${
                            form.reminderDate
                              ? "focus-within:border-zinc-700 focus-within:bg-zinc-900"
                              : "opacity-40"
                          }`}
                        >
                          <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-zinc-500 sm:flex">
                            <Clock3 size={15} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[10px] tracking-wider text-zinc-600 uppercase">
                              Time
                            </span>
                            <input
                              type="time"
                              value={form.reminderTime}
                              disabled={!form.reminderDate}
                              onChange={(e) =>
                                setForm((prev) => ({
                                  ...prev,
                                  reminderTime: e.target.value,
                                }))
                              }
                              className="mt-0.5 block w-full bg-transparent text-sm text-white outline-none disabled:cursor-not-allowed [color-scheme:dark]"
                            />
                          </span>
                        </label>
                      </div>

                      <div className="flex items-center justify-between gap-3 rounded-xl bg-zinc-900/40 px-3 py-2.5">
                        <div className="flex min-w-0 items-center gap-2">
                          <Bell size={13} className="shrink-0 text-zinc-600" />
                          <p className="truncate text-[11px] text-zinc-600">
                            {form.reminderDate
                              ? "Exact reminder time saved with this todo"
                              : "Choose a date and exact time"}
                          </p>
                        </div>

                        {form.reminderDate && (
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                reminderDate: "",
                                reminderTime: "",
                              }))
                            }
                            className="shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-zinc-500 transition hover:bg-zinc-800 hover:text-white"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                  </TodoFormSection>

                  {/* Repeat */}
                  <TodoFormSection
                    icon={<Repeat size={17} />}
                    title="Repeat"
                    summary={repeatSummary}
                    accent="violet"
                    open={openSection === "repeat"}
                    onToggle={() => toggleSection("repeat")}
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              repeatEnabled: false,
                            }))
                          }
                          className={`rounded-full border px-3 py-1.5 text-xs font-medium transition active:scale-95 ${
                            !form.repeatEnabled
                              ? "border-transparent bg-zinc-800 text-white"
                              : "border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300"
                          }`}
                        >
                          Doesn&apos;t repeat
                        </button>

                        {REPEAT_OPTIONS.map((option) => {
                          const active =
                            form.repeatEnabled &&
                            form.repeatFrequency === option.value;

                          return (
                            <button
                              key={option.value}
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  repeatEnabled: true,
                                  repeatFrequency: option.value,
                                  repeatInterval: prev.repeatInterval || 1,
                                  repeatWeekdays:
                                    prev.repeatWeekdays.length > 0
                                      ? prev.repeatWeekdays
                                      : [new Date().getDay()],
                                  repeatDailyTimes:
                                    prev.repeatDailyTimes.length > 0
                                      ? prev.repeatDailyTimes
                                      : ["09:00"],
                                }))
                              }
                              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition active:scale-95 ${
                                active
                                  ? "border-transparent bg-violet-800 text-white"
                                  : "border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300"
                              }`}
                            >
                              {option.label}
                            </button>
                          );
                        })}
                      </div>

                      {form.repeatEnabled && (
                        <>
                          {form.repeatFrequency === "daily" && (
                            <div className="space-y-3">
                              <label className="flex min-h-14 items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 px-3">
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[10px] tracking-wider text-zinc-600 uppercase">
                                    Schedule
                                  </span>
                                  <span className="mt-0.5 block text-sm text-white">
                                    {form.repeatInterval === 1
                                      ? "Every day"
                                      : `Every ${form.repeatInterval} days`}
                                  </span>
                                </span>
                              </label>

                              <div className="flex items-center gap-2">
                                <span className="text-xs text-zinc-500">
                                  Repeat every
                                </span>
                                <input
                                  type="number"
                                  min={1}
                                  value={form.repeatInterval}
                                  onChange={(e) =>
                                    setForm((prev) => ({
                                      ...prev,
                                      repeatInterval: Math.max(
                                        1,
                                        Number(e.target.value) || 1,
                                      ),
                                    }))
                                  }
                                  className="w-20 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-sm text-white outline-none focus:border-zinc-600"
                                />
                                <span className="text-xs text-zinc-500">
                                  day(s)
                                </span>
                              </div>

                              {form.repeatInterval === 1 && (
                                <div className="space-y-2">
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs font-medium text-zinc-400">
                                      Times per day
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setForm((prev) => ({
                                          ...prev,
                                          repeatDailyTimes: [
                                            ...prev.repeatDailyTimes,
                                            "09:00",
                                          ],
                                        }))
                                      }
                                      className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium text-violet-400 transition hover:bg-violet-500/10"
                                    >
                                      <Plus size={13} />
                                      Add time
                                    </button>
                                  </div>

                                  {form.repeatDailyTimes.map((time, index) => (
                                    <div
                                      key={`${index}-${time}`}
                                      className="flex items-center gap-2"
                                    >
                                      <Clock3
                                        size={15}
                                        className="shrink-0 text-zinc-600"
                                      />
                                      <input
                                        type="time"
                                        value={time}
                                        onChange={(e) =>
                                          setForm((prev) => ({
                                            ...prev,
                                            repeatDailyTimes:
                                              prev.repeatDailyTimes.map(
                                                (item, i) =>
                                                  i === index
                                                    ? e.target.value
                                                    : item,
                                              ),
                                          }))
                                        }
                                        className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900/50 px-3 py-2.5 text-sm text-white outline-none [color-scheme:dark] focus:border-zinc-600"
                                      />
                                      {form.repeatDailyTimes.length > 1 && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setForm((prev) => ({
                                              ...prev,
                                              repeatDailyTimes:
                                                prev.repeatDailyTimes.filter(
                                                  (_, i) => i !== index,
                                                ),
                                            }))
                                          }
                                          className="rounded-lg p-2 text-zinc-600 transition hover:bg-zinc-900 hover:text-red-400"
                                          aria-label="Remove time"
                                        >
                                          <X size={14} />
                                        </button>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {form.repeatFrequency === "weekly" && (
                            <div className="space-y-3">
                              <label className="flex min-h-14 items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 px-3">
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[10px] tracking-wider text-zinc-600 uppercase">
                                    Week interval
                                  </span>
                                  <span className="flex items-center gap-2 mt-1">
                                    <input
                                      type="number"
                                      min={1}
                                      value={form.repeatInterval}
                                      onChange={(e) =>
                                        setForm((prev) => ({
                                          ...prev,
                                          repeatInterval: Math.max(
                                            1,
                                            Number(e.target.value) || 1,
                                          ),
                                        }))
                                      }
                                      className="w-16 bg-transparent text-sm text-white outline-none"
                                    />
                                    <span className="text-sm text-zinc-400">
                                      week(s)
                                    </span>
                                  </span>
                                </span>
                              </label>

                              <div>
                                <p className="mb-2 text-xs font-medium text-zinc-400">
                                  On these days
                                </p>
                                <div className="grid grid-cols-7 gap-1.5">
                                  {WEEKDAYS.map((day) => {
                                    const selected =
                                      form.repeatWeekdays.includes(day.value);
                                    return (
                                      <button
                                        key={day.value}
                                        type="button"
                                        onClick={() =>
                                          setForm((prev) => ({
                                            ...prev,
                                            repeatWeekdays: selected
                                              ? prev.repeatWeekdays.filter(
                                                  (value) =>
                                                    value !== day.value,
                                                )
                                              : [
                                                  ...prev.repeatWeekdays,
                                                  day.value,
                                                ].sort((a, b) => a - b),
                                          }))
                                        }
                                        className={`rounded-lg border py-2 text-[11px] font-medium transition ${
                                          selected
                                            ? "border-violet-500/30 bg-violet-500/15 text-violet-300"
                                            : "border-zinc-800 bg-zinc-900/50 text-zinc-600 hover:text-zinc-300"
                                        }`}
                                      >
                                        {day.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>

                              <label className="flex min-h-14 items-center rounded-xl border border-zinc-800 bg-zinc-900/50 px-3">
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[10px] tracking-wider text-zinc-600 uppercase">
                                    Time
                                  </span>
                                  <input
                                    type="time"
                                    value={form.repeatTime}
                                    onChange={(e) =>
                                      setForm((prev) => ({
                                        ...prev,
                                        repeatTime: e.target.value || "09:00",
                                      }))
                                    }
                                    className="mt-0.5 block w-full bg-transparent text-sm text-white outline-none [color-scheme:dark]"
                                  />
                                </span>
                              </label>
                            </div>
                          )}

                          {form.repeatFrequency === "monthly" && (
                            <>
                              <div className="grid grid-cols-2 gap-2">
                                <label className="flex min-h-14 items-center rounded-xl border border-zinc-800 bg-zinc-900/50 px-3">
                                  <span className="min-w-0 flex-1">
                                    <span className="block text-[10px] tracking-wider text-zinc-600 uppercase">
                                      Every
                                    </span>
                                    <span className="flex items-center gap-2 mt-1">
                                      <input
                                        type="number"
                                        min={1}
                                        value={form.repeatInterval}
                                        onChange={(e) =>
                                          setForm((prev) => ({
                                            ...prev,
                                            repeatInterval: Math.max(
                                              1,
                                              Number(e.target.value) || 1,
                                            ),
                                          }))
                                        }
                                        className="w-14 bg-transparent text-sm text-white outline-none"
                                      />
                                      <span className="text-sm text-zinc-400">
                                        month(s)
                                      </span>
                                    </span>
                                  </span>
                                </label>

                                <label className="flex min-h-14 items-center rounded-xl border border-zinc-800 bg-zinc-900/50 px-3">
                                  <span className="min-w-0 flex-1">
                                    <span className="block text-[10px] tracking-wider text-zinc-600 uppercase">
                                      Day of month
                                    </span>
                                    <input
                                      type="number"
                                      min={1}
                                      max={31}
                                      value={form.repeatDayOfMonth}
                                      onChange={(e) =>
                                        setForm((prev) => ({
                                          ...prev,
                                          repeatDayOfMonth: Math.min(
                                            31,
                                            Math.max(
                                              1,
                                              Number(e.target.value) || 1,
                                            ),
                                          ),
                                        }))
                                      }
                                      className="mt-0.5 block w-full bg-transparent text-sm text-white outline-none"
                                    />
                                  </span>
                                </label>
                              </div>

                              <label className="mt-3 flex min-h-14 items-center rounded-xl border border-zinc-800 bg-zinc-900/50 px-3">
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[10px] tracking-wider text-zinc-600 uppercase">
                                    Time
                                  </span>
                                  <input
                                    type="time"
                                    value={form.repeatTime}
                                    onChange={(e) =>
                                      setForm((prev) => ({
                                        ...prev,
                                        repeatTime: e.target.value || "09:00",
                                      }))
                                    }
                                    className="mt-0.5 block w-full bg-transparent text-sm text-white outline-none [color-scheme:dark]"
                                  />
                                </span>
                              </label>
                            </>
                          )}

                          {form.repeatFrequency === "yearly" && (
                            <>
                              <div className="grid grid-cols-2 gap-2">
                                <label className="flex min-h-14 items-center rounded-xl border border-zinc-800 bg-zinc-900/50 px-3">
                                  <span className="min-w-0 flex-1">
                                    <span className="block text-[10px] tracking-wider text-zinc-600 uppercase">
                                      Every
                                    </span>
                                    <span className="flex items-center gap-2 mt-1">
                                      <input
                                        type="number"
                                        min={1}
                                        value={form.repeatInterval}
                                        onChange={(e) =>
                                          setForm((prev) => ({
                                            ...prev,
                                            repeatInterval: Math.max(
                                              1,
                                              Number(e.target.value) || 1,
                                            ),
                                          }))
                                        }
                                        className="w-14 bg-transparent text-sm text-white outline-none"
                                      />
                                      <span className="text-sm text-zinc-400">
                                        year(s)
                                      </span>
                                    </span>
                                  </span>
                                </label>

                                <label className="flex min-h-14 items-center rounded-xl border border-zinc-800 bg-zinc-900/50 px-3">
                                  <span className="min-w-0 flex-1">
                                    <span className="block text-[10px] tracking-wider text-zinc-600 uppercase">
                                      Month
                                    </span>
                                    <select
                                      value={form.repeatMonth}
                                      onChange={(e) =>
                                        setForm((prev) => ({
                                          ...prev,
                                          repeatMonth: Number(e.target.value),
                                        }))
                                      }
                                      className="mt-0.5 block w-full bg-transparent text-sm text-white outline-none [color-scheme:dark]"
                                    >
                                      {Array.from({ length: 12 }, (_, i) => (
                                        <option key={i + 1} value={i + 1}>
                                          {new Date(2000, i, 1).toLocaleString(
                                            "en-US",
                                            { month: "long" },
                                          )}
                                        </option>
                                      ))}
                                    </select>
                                  </span>
                                </label>

                                <label className="col-span-2 flex min-h-14 items-center rounded-xl border border-zinc-800 bg-zinc-900/50 px-3">
                                  <span className="min-w-0 flex-1">
                                    <span className="block text-[10px] tracking-wider text-zinc-600 uppercase">
                                      Day
                                    </span>
                                    <input
                                      type="number"
                                      min={1}
                                      max={31}
                                      value={form.repeatMonthDay}
                                      onChange={(e) =>
                                        setForm((prev) => ({
                                          ...prev,
                                          repeatMonthDay: Math.min(
                                            31,
                                            Math.max(
                                              1,
                                              Number(e.target.value) || 1,
                                            ),
                                          ),
                                        }))
                                      }
                                      className="mt-0.5 block w-full bg-transparent text-sm text-white outline-none"
                                    />
                                  </span>
                                </label>
                              </div>

                              <label className="mt-3 flex min-h-14 items-center rounded-xl border border-zinc-800 bg-zinc-900/50 px-3">
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[10px] tracking-wider text-zinc-600 uppercase">
                                    Time
                                  </span>
                                  <input
                                    type="time"
                                    value={form.repeatTime}
                                    onChange={(e) =>
                                      setForm((prev) => ({
                                        ...prev,
                                        repeatTime: e.target.value || "09:00",
                                      }))
                                    }
                                    className="mt-0.5 block w-full bg-transparent text-sm text-white outline-none [color-scheme:dark]"
                                  />
                                </span>
                              </label>
                            </>
                          )}

                          {repeatPreviewOccurrences.length > 0 && (
                            <div className="rounded-xl bg-zinc-900/40 px-3 py-2.5">
                              <p className="text-[10px] tracking-wider text-zinc-600 uppercase">
                                Next 3 occurrences
                              </p>
                              <div className="mt-1.5 space-y-1">
                                {repeatPreviewOccurrences.map(
                                  (occurrence, index) => (
                                    <p
                                      key={`${occurrence.toISOString()}-${index}`}
                                      className="text-xs text-zinc-300"
                                    >
                                      {formatRepeatOccurrence(occurrence)}
                                    </p>
                                  ),
                                )}
                              </div>
                            </div>
                          )}

                          <label className="flex min-h-14 items-center rounded-xl border border-zinc-800 bg-zinc-900/50 px-3">
                            <span className="min-w-0 flex-1">
                              <span className="block text-[10px] tracking-wider text-zinc-600 uppercase">
                                Starts from
                              </span>
                              <input
                                type="date"
                                value={form.repeatStartDate}
                                min={today}
                                onChange={(e) =>
                                  setForm((prev) => ({
                                    ...prev,
                                    repeatStartDate: e.target.value,
                                  }))
                                }
                                className="mt-0.5 block w-full bg-transparent text-sm text-white outline-none [color-scheme:dark]"
                              />
                            </span>
                          </label>

                          <label className="flex min-h-14 items-center rounded-xl border border-zinc-800 bg-zinc-900/50 px-3">
                            <span className="min-w-0 flex-1">
                              <span className="block text-[10px] tracking-wider text-zinc-600 uppercase">
                                Ends (optional)
                              </span>
                              <input
                                type="date"
                                value={form.repeatEndDate}
                                min={form.repeatStartDate || today}
                                onChange={(e) =>
                                  setForm((prev) => ({
                                    ...prev,
                                    repeatEndDate: e.target.value,
                                  }))
                                }
                                className="mt-0.5 block w-full bg-transparent text-sm text-white outline-none [color-scheme:dark]"
                              />
                            </span>
                          </label>
                        </>
                      )}
                    </div>
                  </TodoFormSection>

                  {/* Attachments -- files stay local until the Todo is submitted */}
                  <TodoFormSection
                    icon={<Paperclip size={17} />}
                    title="Attachments"
                    summary={attachmentSummary}
                    accent="cyan"
                    open={openSection === "attachments"}
                    onToggle={() => toggleSection("attachments")}
                  >
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="group flex min-h-14 w-full items-center gap-3 rounded-xl border border-dashed border-zinc-800 bg-zinc-900/30 px-4 text-left transition-all hover:border-zinc-700 hover:bg-zinc-900/70 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-zinc-500 transition group-hover:bg-zinc-800 group-hover:text-zinc-300">
                          <Plus size={17} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-medium text-zinc-300">
                            Add attachment
                          </span>
                          <span className="mt-0.5 block text-[10px] text-zinc-600">
                            Select one or more files
                          </span>
                        </span>
                        <Paperclip
                          size={15}
                          className="shrink-0 text-zinc-700"
                        />
                      </button>

                      <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        onChange={handleFilesSelected}
                        className="hidden"
                      />

                      {attachmentCount > 0 && (
                        <div className="space-y-1.5">
                          {[
                            ...form.attachments,
                            ...pendingFiles.map(({ id, file }) => ({
                              fileId: id,
                              fileName: file.name,
                              mimeType: file.type || undefined,
                              size: file.size,
                            })),
                          ].map((attachment) => (
                            <div
                              key={attachment.fileId}
                              className="group flex items-center gap-3 rounded-xl border border-zinc-900 bg-zinc-900/40 px-3 py-2.5 transition hover:border-zinc-800 hover:bg-zinc-900/70"
                            >
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-zinc-500">
                                <FileText size={16} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-medium text-zinc-200">
                                  {attachment.fileName}
                                </p>
                                {attachment.size ? (
                                  <p className="mt-0.5 text-[10px] text-zinc-600">
                                    {formatFileSize(attachment.size)}
                                  </p>
                                ) : null}
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  removeAttachment(attachment.fileId)
                                }
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-700 opacity-100 transition hover:bg-red-500/10 hover:text-red-400 sm:opacity-0 sm:group-hover:opacity-100"
                                aria-label={`Remove ${attachment.fileName}`}
                              >
                                <X size={15} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </TodoFormSection>
                </div>
              </>
            )}

            {/* Delete -- only when editing an existing Todo */}
            {isUpdate && !viewMode && (
              <div className="mt-6">
                {confirmingDelete ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-red-500/20 bg-red-500/5 px-3.5 py-3">
                    <p className="text-xs text-red-300">
                      Delete this todo permanently?
                    </p>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmingDelete(false)}
                        className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleDelete}
                        disabled={deleting}
                        className="flex items-center gap-1.5 rounded-lg bg-red-500/90 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-red-500 disabled:opacity-50"
                      >
                        {deleting && (
                          <Loader2 size={12} className="animate-spin" />
                        )}
                        Delete
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(true)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-900 py-2.5 text-xs font-medium text-zinc-600 transition hover:border-red-500/20 hover:text-red-400"
                  >
                    <Trash2 size={13} />
                    Delete todo
                  </button>
                )}
              </div>
            )}
          </div>
        </main>

        {/* Save / Edit bar */}
        {!viewMode && (
          <footer className="shrink-0 border-t border-zinc-900 bg-zinc-950/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:p-4">
            <div className="mx-auto max-w-2xl">
              <button
                type="button"
                onClick={handleSubmit}
                disabled={loading}
                className={`flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${accent.solid} ${accent.solidText}`}
              >
                {loading ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    {isUpdate ? "Saving..." : "Adding..."}
                  </>
                ) : (
                  <>
                    <Save size={18} />
                    {isUpdate ? "Save changes" : "Add todo"}
                  </>
                )}
              </button>
            </div>
          </footer>
        )}
      </div>
    </div>
  );
};

export default TodoForm;
