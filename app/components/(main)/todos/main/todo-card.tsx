"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";

import {
  CalendarClock,
  Check,
  Paperclip,
  Repeat,
  Bell,
} from "lucide-react";

import { type TodoItem } from "@/app/actions/(main)/todos/main/todo";

import { getCategoryAccent } from "@/app/lib/(main)/notes/colors/accent-color";

import {
  getDueLabel,
  getDueStatus,
  DUE_STATUS_ACCENT,
} from "@/app/lib/(main)/todos/helpers/due-date";

type TodoCardProps = {
  todo: TodoItem;
  onToggleComplete: (id: string) => void;
  // Reserved for the next slice (detail/edit view) — not wired up yet.
  onOpen?: (todo: TodoItem) => void;
};

// A single tap only "arms" the checkbox; a second tap within this window
// actually confirms the completion change.
const CONFIRM_WINDOW_MS = 2500;

const TodoCard = ({
  todo,
  onToggleComplete,
  onOpen,
}: TodoCardProps) => {
  const [confirming, setConfirming] = useState(false);

  const confirmTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const dueStatus = todo.dueDate ? getDueStatus(todo.dueDate) : null;
  const dueAccent = dueStatus ? DUE_STATUS_ACCENT[dueStatus] : null;

  const categoryAccent = todo.category
    ? getCategoryAccent(todo.category)
    : null;

  const repeatLabel = todo.repeat?.frequency
    ? todo.repeat.frequency.charAt(0).toUpperCase() +
      todo.repeat.frequency.slice(1)
    : null;

  // Reminder
  const reminderAt = todo.reminder?.at
    ? new Date(todo.reminder.at)
    : null;

  // Total attachments
  const attachmentCount = todo.attachments?.length ?? 0;

  const clearConfirmTimeout = () => {
    if (confirmTimeoutRef.current) {
      clearTimeout(confirmTimeoutRef.current);
      confirmTimeoutRef.current = null;
    }
  };

  useEffect(() => clearConfirmTimeout, []);

  const handleCheckboxClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();

    if (!confirming) {
      setConfirming(true);

      confirmTimeoutRef.current = setTimeout(() => {
        setConfirming(false);
        confirmTimeoutRef.current = null;
      }, CONFIRM_WINDOW_MS);

      return;
    }

    clearConfirmTimeout();
    setConfirming(false);

    onToggleComplete(todo._id);
  };

  const checkboxLabel = confirming
    ? todo.completed
      ? "Tap again to reopen todo"
      : "Tap again to complete todo"
    : todo.completed
      ? "Mark todo incomplete"
      : "Mark todo complete";

  return (
    <div
      className={`group flex items-start gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 px-3.5 py-3 transition hover:border-zinc-700 hover:bg-zinc-900 ${
        onOpen ? "cursor-pointer active:scale-[0.99]" : ""
      }`}
      onClick={() => onOpen?.(todo)}
      role={onOpen ? "button" : undefined}
    >
      <button
        type="button"
        aria-label={checkboxLabel}
        title={checkboxLabel}
        onClick={handleCheckboxClick}
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
          todo.completed
            ? confirming
              ? "border-violet-500 bg-violet-500/40 text-white/70"
              : "border-violet-500 bg-violet-500 text-white"
            : confirming
              ? "border-violet-400 text-violet-400"
              : "border-zinc-700 text-transparent hover:border-zinc-500"
        } ${
          confirming
            ? "ring-2 ring-violet-400/60 ring-offset-2 ring-offset-zinc-900"
            : ""
        }`}
      >
        <Check size={12} strokeWidth={3} />
      </button>

      <div className="min-w-0 flex-1">
        <p
          className={`truncate text-sm font-medium ${
            todo.completed
              ? "text-zinc-600 line-through"
              : "text-zinc-200"
          }`}
        >
          {todo.title}
        </p>

        {(todo.dueDate ||
          todo.category ||
          repeatLabel ||
          reminderAt ||
          attachmentCount > 0) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
            {/* Due */}
            {todo.dueDate && dueAccent && (
              <span
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium ${dueAccent.soft} ${dueAccent.text}`}
              >
                <CalendarClock size={11} />
                {getDueLabel(todo.dueDate)}
              </span>
            )}

            {/* Reminder */}
            {reminderAt && (
              <span className="inline-flex items-center gap-1 rounded-md bg-orange-500/10 px-1.5 py-0.5 font-medium text-orange-300">
                <Bell size={11} />
                {reminderAt.toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                })}{" "}
                {reminderAt.toLocaleTimeString(undefined, {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            )}

            {/* Category */}
            {todo.category && categoryAccent && (
              <span
                className={`truncate rounded-md px-1.5 py-0.5 ${categoryAccent.soft} ${categoryAccent.text}`}
              >
                {todo.category}
              </span>
            )}

            {/* Repeat */}
            {repeatLabel && (
              <span className="inline-flex items-center gap-1 rounded-md bg-zinc-800 px-1.5 py-0.5 text-zinc-400">
                <Repeat size={11} />
                {repeatLabel}
              </span>
            )}

            {/* Attachments */}
            {attachmentCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-cyan-500/10 px-1.5 py-0.5 font-medium text-cyan-300">
                <Paperclip size={11} />
                {attachmentCount}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default TodoCard;