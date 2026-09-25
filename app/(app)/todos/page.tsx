"use client";

import { useMemo, useState } from "react";

import Link from "next/link";

import {
  ArrowLeft,
  ArrowRight,
  Bell,
  CalendarClock,
  ListTodo,
  PartyPopper,
  Plus,
  Repeat,
} from "lucide-react";

import { useTodosData } from "@/app/context/todos-data-context";

import { TodoHomeSkeleton } from "@/app/components/(main)/todos/ui/skeletons";

import TodoSection from "@/app/components/(main)/todos/main/todo-section";

type TodoFilter = "all" | "reminders" | "due" | "repeat" | "other";

const Page = () => {
  const {
    todos,
    loading,
    toggleCompletion,
    openAddTodoModal,
    openEditTodoModal,
  } = useTodosData();

  const [activeFilter, setActiveFilter] = useState<TodoFilter>("all");

  const open = todos.filter((todo) => !todo.completed);

  /*
   * Sections intentionally don't overlap.
   *
   * Priority:
   * 1. Repeat
   * 2. Reminder
   * 3. Due
   * 4. Other
   *
   * A Todo with multiple properties appears in only one section.
   */

  const repeating = useMemo(
    () => open.filter((todo) => Boolean(todo.repeat?.frequency)),
    [open],
  );

  const reminders = useMemo(
    () =>
      open.filter(
        (todo) => !todo.repeat?.frequency && Boolean(todo.reminder?.at),
      ),
    [open],
  );

  const due = useMemo(
    () =>
      open.filter(
        (todo) =>
          !todo.repeat?.frequency &&
          !todo.reminder?.at &&
          Boolean(todo.dueDate),
      ),
    [open],
  );

  const other = useMemo(
    () =>
      open.filter(
        (todo) =>
          !todo.repeat?.frequency && !todo.reminder?.at && !todo.dueDate,
      ),
    [open],
  );

  const hasTodos = todos.length > 0;

  const allCaughtUp = hasTodos && open.length === 0;

  const showAll = activeFilter === "all";

  return (
    <div className="m-1">
      {/* Header */}
      <header className="sticky top-0 left-0 z-20 flex items-center justify-between border-b border-zinc-900 bg-zinc-950 p-2">
        <div className="flex items-center gap-1">
          <Link
            href="/"
            aria-label="Back to home"
            className="mr-1 rounded-lg p-1 text-zinc-500 transition hover:bg-zinc-900 hover:text-white"
          >
            <ArrowLeft size={16} />
          </Link>

          <ListTodo size={16} className="text-violet-400" />

          <span className="text-violet-200">Todos</span>
        </div>

        <Link
          href="/todos/all"
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-zinc-500 transition hover:bg-zinc-900 hover:text-zinc-300"
        >
          View all
          <ArrowRight size={12} />
        </Link>
      </header>

      {loading ? (
        <TodoHomeSkeleton />
      ) : !hasTodos ? (
        <div className="mx-2 mt-16 flex flex-col items-center gap-3 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-400">
            <ListTodo size={26} />
          </div>

          <p className="text-sm font-medium text-zinc-300">No todos yet</p>

          <p className="max-w-xs text-xs text-zinc-600">
            Once you add todos, they&apos;ll show up here.
          </p>
        </div>
      ) : (
        <>
          {/* Category filters */}
          <div className="mx-2 mt-3 flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            <button
              type="button"
              onClick={() => setActiveFilter("all")}
              className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                activeFilter === "all"
                  ? "border-zinc-600 bg-zinc-800 text-white"
                  : "border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300"
              }`}
            >
              All
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter("reminders")}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                activeFilter === "reminders"
                  ? "border-orange-500/30 bg-orange-500/10 text-orange-300"
                  : "border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300"
              }`}
            >
              <Bell size={12} />
              Reminders
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter("due")}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                activeFilter === "due"
                  ? "border-sky-500/30 bg-sky-500/10 text-sky-300"
                  : "border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300"
              }`}
            >
              <CalendarClock size={12} />
              Due
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter("repeat")}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                activeFilter === "repeat"
                  ? "border-violet-500/30 bg-violet-500/10 text-violet-300"
                  : "border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300"
              }`}
            >
              <Repeat size={12} />
              Repeat
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter("other")}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                activeFilter === "other"
                  ? "border-zinc-600 bg-zinc-800 text-zinc-200"
                  : "border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300"
              }`}
            >
              <ListTodo size={12} />
              Other
            </button>
          </div>

          {/* Content */}
          <div className="mt-3">
            {allCaughtUp ? (
              <div className="mx-2 mb-6 flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 px-3.5 py-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
                  <PartyPopper size={16} />
                </div>

                <div className="min-w-0">
                  <p className="text-sm font-medium text-zinc-200">
                    All caught up
                  </p>

                  <p className="text-[11px] text-zinc-600">
                    Nothing open needs your attention right now.
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* All */}
                {showAll && (
                  <>
                    <TodoSection
                      title="Reminders"
                      icon={Bell}
                      iconWrapClass="bg-orange-500/10 text-orange-400"
                      todos={reminders}
                      onToggleComplete={toggleCompletion}
                      onOpenTodo={openEditTodoModal}
                    />

                    <TodoSection
                      title="Due"
                      icon={CalendarClock}
                      iconWrapClass="bg-sky-500/10 text-sky-400"
                      todos={due}
                      onToggleComplete={toggleCompletion}
                      onOpenTodo={openEditTodoModal}
                    />

                    <TodoSection
                      title="Repeat"
                      icon={Repeat}
                      iconWrapClass="bg-violet-500/10 text-violet-400"
                      todos={repeating}
                      onToggleComplete={toggleCompletion}
                      onOpenTodo={openEditTodoModal}
                    />

                    <TodoSection
                      title="Other"
                      icon={ListTodo}
                      iconWrapClass="bg-zinc-500/10 text-zinc-400"
                      todos={other}
                      onToggleComplete={toggleCompletion}
                      onOpenTodo={openEditTodoModal}
                    />
                  </>
                )}

                {/* Reminders only */}
                {activeFilter === "reminders" && (
                  <TodoSection
                    title="Reminders"
                    icon={Bell}
                    iconWrapClass="bg-orange-500/10 text-orange-400"
                    todos={reminders}
                    onToggleComplete={toggleCompletion}
                    onOpenTodo={openEditTodoModal}
                  />
                )}

                {/* Due only */}
                {activeFilter === "due" && (
                  <TodoSection
                    title="Due"
                    icon={CalendarClock}
                    iconWrapClass="bg-sky-500/10 text-sky-400"
                    todos={due}
                    onToggleComplete={toggleCompletion}
                    onOpenTodo={openEditTodoModal}
                  />
                )}

                {/* Repeat only */}
                {activeFilter === "repeat" && (
                  <TodoSection
                    title="Repeat"
                    icon={Repeat}
                    iconWrapClass="bg-violet-500/10 text-violet-400"
                    todos={repeating}
                    onToggleComplete={toggleCompletion}
                    onOpenTodo={openEditTodoModal}
                  />
                )}

                {/* Other only */}
                {activeFilter === "other" && (
                  <TodoSection
                    title="Other"
                    icon={ListTodo}
                    iconWrapClass="bg-zinc-500/10 text-zinc-400"
                    todos={other}
                    onToggleComplete={toggleCompletion}
                    onOpenTodo={openEditTodoModal}
                  />
                )}
              </>
            )}
          </div>
        </>
      )}

      {/* Add Todo */}
      <button
        type="button"
        aria-label="Add todo"
        className="fixed bottom-5 left-[85%] z-40 flex -translate-x-1/2 scale-150 cursor-pointer items-center gap-2 rounded-lg bg-zinc-800 p-2 text-zinc-300 backdrop-blur-2xl transition hover:bg-zinc-700 hover:text-white sm:bottom-10 sm:left-[66%]"
        onClick={openAddTodoModal}
      >
        <Plus size={14} />
      </button>
    </div>
  );
};

export default Page;
