"use client";

import { useMemo, useState } from "react";

import Link from "next/link";

import {
  ArrowLeft,
  ChevronDown,
  ListTodo,
  Plus,
  Search,
  Undo2,
  X,
} from "lucide-react";

import { useTodosData } from "@/app/context/todos-data-context";

import { TodoListSkeleton } from "@/app/components/(main)/todos/ui/skeletons";

import TodoCard from "@/app/components/(main)/todos/main/todo-card";

import { getCategoryAccent } from "@/app/lib/(main)/notes/colors/accent-color";

type RepeatFilter = "all" | string;

const AllTodosPage = () => {
  const {
    todos,
    loading,
    toggleCompletion,
    openAddTodoModal,
    openEditTodoModal,
  } = useTodosData();

  const [query, setQuery] = useState("");

  // null = All categories
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  // Simple property filters
  const [showDue, setShowDue] = useState(false);
  const [showReminder, setShowReminder] = useState(false);
  const [showAttachments, setShowAttachments] = useState(false);

  // "all" = any repeating todo
  // otherwise = specific repeat frequency
  const [repeatFilter, setRepeatFilter] = useState<RepeatFilter>("all");

  const [repeatOpen, setRepeatOpen] = useState(false);

  const categories = useMemo(() => {
    const set = new Set<string>();

    todos.forEach((todo) => {
      if (todo.category) {
        set.add(todo.category);
      }
    });

    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [todos]);

  /*
   * Get repeat frequencies from the todos themselves.
   *
   * This means if your schema supports:
   * daily
   * weekly
   * monthly
   * yearly
   * etc.
   *
   * they automatically appear here without hardcoding every option.
   */
  const repeatFrequencies = useMemo(() => {
    const set = new Set<string>();

    todos.forEach((todo) => {
      const frequency = todo.repeat?.frequency;

      if (frequency) {
        set.add(frequency);
      }
    });

    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [todos]);

  const formatRepeatFrequency = (frequency: string) => {
    return frequency
      .replace(/[-_]/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  };

  const hasDue = (todo: (typeof todos)[number]) => {
    return Boolean(todo.dueDate);
  };

  const hasReminder = (todo: (typeof todos)[number]) => {
    return Boolean(todo.reminder?.at);
  };

  const hasAttachments = (todo: (typeof todos)[number]) => {
    return Boolean(todo.attachments?.length);
  };

  const hasRepeat = (todo: (typeof todos)[number]) => {
    return Boolean(todo.repeat?.frequency);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    return todos.filter((todo) => {
      // -------------------------
      // Category
      // -------------------------
      if (activeCategory && todo.category !== activeCategory) {
        return false;
      }

      // -------------------------
      // Search
      // -------------------------
      if (q) {
        const matchesSearch =
          todo.title.toLowerCase().includes(q) ||
          (todo.description || "").toLowerCase().includes(q);

        if (!matchesSearch) {
          return false;
        }
      }

      // -------------------------
      // Due filter
      // -------------------------
      if (showDue && !hasDue(todo)) {
        return false;
      }

      // -------------------------
      // Reminder filter
      // -------------------------
      if (showReminder && !hasReminder(todo)) {
        return false;
      }

      // -------------------------
      // Attachment filter
      // -------------------------
      if (showAttachments && !hasAttachments(todo)) {
        return false;
      }

      // -------------------------
      // Repeat filter
      // -------------------------
      if (repeatFilter !== "all") {
        if (todo.repeat?.frequency !== repeatFilter) {
          return false;
        }
      }

      return true;
    });
  }, [
    todos,
    query,
    activeCategory,
    showDue,
    showReminder,
    showAttachments,
    repeatFilter,
  ]);

  const active = filtered.filter((todo) => !todo.completed);

  const completed = filtered.filter((todo) => todo.completed);

  const isFiltering =
    query.trim().length > 0 ||
    activeCategory !== null ||
    showDue ||
    showReminder ||
    showAttachments ||
    repeatFilter !== "all";

  const clearFilters = () => {
    setActiveCategory(null);
    setShowDue(false);
    setShowReminder(false);
    setShowAttachments(false);
    setRepeatFilter("all");
    setRepeatOpen(false);
  };

  const hasPropertyFilters =
    showDue ||
    showReminder ||
    showAttachments ||
    repeatFilter !== "all";

  return (
    <div className="m-1">
      {/* Header */}
      <header className="sticky top-0 left-0 z-20 flex items-center gap-1 border-b border-zinc-900 bg-zinc-950 p-2">
        <Link
          href="/todos"
          aria-label="Back to Todos"
          className="mr-1 rounded-lg p-1 text-zinc-500 transition hover:bg-zinc-900 hover:text-white"
        >
          <ArrowLeft size={16} />
        </Link>

        <ListTodo size={16} className="text-violet-400" />

        <span className="text-violet-200">All Todos</span>
      </header>

      {/* Search + Filters */}
      <div className="mx-2 mt-3 space-y-3">
        {/* Search */}
        <div className="relative">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-600"
          />

          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search todos"
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-2.5 pr-8 pl-9 text-sm text-white outline-none transition-colors placeholder:text-zinc-600 focus:border-zinc-600"
          />

          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-600 transition hover:text-zinc-300"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Categories */}
        {categories.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveCategory(null)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                activeCategory === null
                  ? "border-zinc-600 bg-zinc-800 text-white"
                  : "border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300"
              }`}
            >
              All
            </button>

            {categories.map((cat) => {
              const accent = getCategoryAccent(cat);
              const isActive = activeCategory === cat;

              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() =>
                    setActiveCategory(isActive ? null : cat)
                  }
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium capitalize transition ${
                    isActive
                      ? `${accent.softBorder} ${accent.soft} ${accent.text}`
                      : "border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {/* Property filters */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Due */}
          <button
            type="button"
            onClick={() => setShowDue((value) => !value)}
            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              showDue
                ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                : "border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300"
            }`}
          >
            Due
          </button>

          {/* Reminder */}
          <button
            type="button"
            onClick={() => setShowReminder((value) => !value)}
            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              showReminder
                ? "border-orange-500/30 bg-orange-500/10 text-orange-300"
                : "border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300"
            }`}
          >
            Reminder
          </button>

          {/* Repeat */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setRepeatOpen((value) => !value)}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                repeatFilter !== "all"
                  ? "border-violet-500/30 bg-violet-500/10 text-violet-300"
                  : "border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300"
              }`}
            >
              {repeatFilter === "all"
                ? "Repeat"
                : formatRepeatFrequency(repeatFilter)}

              <ChevronDown
                size={12}
                className={`transition-transform ${
                  repeatOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {repeatOpen && (
              <div className="absolute top-full left-0 z-30 mt-1.5 min-w-[150px] overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 p-1 shadow-2xl">
                {/* All repeating */}
                <button
                  type="button"
                  onClick={() => {
                    setRepeatFilter("all");
                    setRepeatOpen(false);
                  }}
                  className={`w-full rounded-lg px-3 py-2 text-left text-xs transition ${
                    repeatFilter === "all"
                      ? "bg-violet-500/10 text-violet-300"
                      : "text-zinc-400 hover:bg-zinc-900 hover:text-white"
                  }`}
                >
                  All
                </button>

                {repeatFrequencies.map((frequency) => (
                  <button
                    key={frequency}
                    type="button"
                    onClick={() => {
                      setRepeatFilter(frequency);
                      setRepeatOpen(false);
                    }}
                    className={`w-full rounded-lg px-3 py-2 text-left text-xs transition ${
                      repeatFilter === frequency
                        ? "bg-violet-500/10 text-violet-300"
                        : "text-zinc-400 hover:bg-zinc-900 hover:text-white"
                    }`}
                  >
                    {formatRepeatFrequency(frequency)}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Attachments */}
          <button
            type="button"
            onClick={() => setShowAttachments((value) => !value)}
            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              showAttachments
                ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-300"
                : "border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300"
            }`}
          >
            Attachments
          </button>

          {/* Clear property filters */}
          {hasPropertyFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-lg px-2 py-1 text-xs text-zinc-600 transition hover:text-zinc-300"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Todo list */}
      {loading ? (
        <TodoListSkeleton />
      ) : (
        <div className="mx-2 mt-4 space-y-6 pb-10">
          {/* Active */}
          <section>
            <h2 className="mb-2 text-xs font-semibold tracking-wide text-zinc-600 uppercase">
              Active{active.length > 0 ? ` (${active.length})` : ""}
            </h2>

            {active.length > 0 ? (
              <div className="space-y-2 sm:grid sm:grid-cols-2  sm:gap-x-2">
                {active.map((todo) => (
                  <TodoCard
                    key={todo._id}
                    todo={todo}
                    onToggleComplete={toggleCompletion}
                    onOpen={openEditTodoModal}
                  />
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-600">
                {isFiltering
                  ? "No active todos match."
                  : "Nothing active — nice work."}
              </p>
            )}
          </section>

          {/* Completed */}
          {completed.length > 0 && (
            <section>
              <h2 className="mb-2 text-xs font-semibold tracking-wide text-zinc-600 uppercase">
                Completed ({completed.length})
              </h2>

              <div className="space-y-2">
                {completed.map((todo) => (
                  <div
                    key={todo._id}
                    className="flex items-center gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <TodoCard
                        todo={todo}
                        onToggleComplete={toggleCompletion}
                        onOpen={openEditTodoModal}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleCompletion(todo._id)}
                      aria-label={`Undo completion of ${todo.title}`}
                      title="Undo completion"
                      className="shrink-0 rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-900 hover:text-violet-300"
                    >
                      <Undo2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Search / filter empty state */}
          {filtered.length === 0 && todos.length > 0 && (
            <p className="text-center text-xs text-zinc-600">
              Nothing matches your search or filter.
            </p>
          )}

          {/* No todos */}
          {todos.length === 0 && (
            <p className="text-center text-xs text-zinc-600">
              No todos yet.
            </p>
          )}
        </div>
      )}

      {/* Add */}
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

export default AllTodosPage;