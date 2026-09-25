import { ReactNode } from "react";
import { TodosDataProvider } from "@/app/context/todos-data-context";
import TodosShell from "@/app/components/(main)/todos/layout/todos-shell";

// Todos world layout. Scoped to /todos/* only, mirroring how the Notes
// world's layout scopes AppDataProvider to /notes/*. Todos doesn't need
// Notes' AppShell (Ask My Notes bar) — that chrome is Notes-specific — but
// it does need its own shell to render the Add/Edit Todo form.
export default function TodosLayout({ children }: { children: ReactNode }) {
  return (
    <TodosDataProvider>
      <TodosShell>{children}</TodosShell>
    </TodosDataProvider>
  );
}
