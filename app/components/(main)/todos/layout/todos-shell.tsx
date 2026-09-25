"use client";

import { type ReactNode } from "react";
import { useTodosData } from "@/app/context/todos-data-context";
import TodoForm from "../main/todo-form";

// Mirrors Notes' AppShell: renders the Add/Edit form on top of whichever
// Todos page is active, and hides that page's own content while the form is
// open (same UX as Notes' AddDataInfo modal).
const TodosShell = ({ children }: { children: ReactNode }) => {
  const { showTodoModal, editingTodo } = useTodosData();

  return (
    <>
      {showTodoModal && (
        // Keyed by the Todo being edited (or "new") so the form always
        // mounts fresh with the right initial values — no stale state
        // carried over from whatever was open before.
        <TodoForm key={editingTodo?._id ?? "new"} />
      )}

      <div className={showTodoModal ? "hidden" : ""}>{children}</div>
    </>
  );
};

export default TodosShell;
