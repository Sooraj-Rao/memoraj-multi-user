"use client";

import { type LucideIcon } from "lucide-react";

import { type TodoItem } from "@/app/actions/(main)/todos/main/todo";
import TodoCard from "./todo-card";

type TodoSectionProps = {
  title: string;
  icon: LucideIcon;
  iconWrapClass: string;
  todos: TodoItem[];
  onToggleComplete: (id: string) => void;
  onOpenTodo?: (todo: TodoItem) => void;
  // Keep Home focused — cap how many items a section shows before pointing
  // the person to "View all" instead of growing forever.
  limit?: number;
};

const TodoSection = ({
  title,
  icon: Icon,
  iconWrapClass,
  todos,
  onToggleComplete,
  onOpenTodo,
  limit = 5,
}: TodoSectionProps) => {
  if (todos.length === 0) return null;

  const visible = todos.slice(0, limit);
  const overflow = todos.length - visible.length;

  return (
    <section className="mx-2 mb-6">
      <div className="mb-2.5 flex items-center gap-2">
        <div
          className={`flex h-7 w-7 items-center justify-center rounded-lg ${iconWrapClass}`}
        >
          <Icon size={14} />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-zinc-300">{title}</h2>
          <p className="text-[11px] text-zinc-600">
            {todos.length} {todos.length === 1 ? "todo" : "todos"}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        {visible.map((todo) => (
          <TodoCard
            key={todo._id}
            todo={todo}
            onToggleComplete={onToggleComplete}
            onOpen={onOpenTodo}
          />
        ))}
      </div>

      {overflow > 0 && (
        <p className="mt-2 text-[11px] text-zinc-600">
          +{overflow} more in{" "}
          <span className="text-zinc-400">View all todos</span>
        </p>
      )}
    </section>
  );
};

export default TodoSection;
