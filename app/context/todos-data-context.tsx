"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import {
  CreateTodo,
  DeleteTodo,
  GetTodos,
  ToggleTodoCompletion,
  UpdateTodo,
  type TodoItem,
} from "@/app/actions/(main)/todos/main/todo";
import { useToast } from "@/app/components/shared/ui/toast";

type ActionResult<T = undefined> = {
  success: boolean;
  message: string;
  data?: T;
};

// Same optional-fields shape CreateTodo/UpdateTodo accept — kept local since
// it's only needed by the form, not by every consumer of this context.
type TodoFormPayload = Parameters<typeof CreateTodo>[0];

type TodosDataContextValue = {
  todos: TodoItem[];
  loading: boolean;
  refetch: () => Promise<void>;
  toggleCompletion: (id: string) => Promise<void>;

  // Add/Edit modal state. `editingTodo` is the exact Todo object the list
  // already has in memory — the form initializes straight from it, so there
  // is no fetch and no empty-state flicker when opening an existing Todo.
  showTodoModal: boolean;
  editingTodo: TodoItem | null;
  openAddTodoModal: () => void;
  openEditTodoModal: (todo: TodoItem) => void;
  closeTodoModal: () => void;

  createTodo: (input: TodoFormPayload) => Promise<ActionResult<TodoItem>>;
  updateTodo: (
    id: string,
    input: TodoFormPayload,
  ) => Promise<ActionResult<TodoItem>>;
  deleteTodo: (id: string) => Promise<ActionResult>;
};

const TodosDataContext = createContext<TodosDataContextValue | null>(null);

export const TodosDataProvider = ({ children }: { children: ReactNode }) => {
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  const refetch = useCallback(async () => {
    const res = await GetTodos();

    if (res.success && res.data) {
      setTodos(res.data);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    refetch();
  }, [refetch]);

  // Optimistic toggle: flips the checkbox immediately, then reconciles with
  // whatever the server actually saved (or reverts on failure). Recurring
  // Todo lifecycle behavior is intentionally not handled here yet.
  const toggleCompletion = useCallback(async (id: string) => {
    setTodos((current) =>
      current.map((todo) =>
        todo._id === id
          ? {
              ...todo,
              completed: !todo.completed,
              completedAt: !todo.completed ? new Date().toISOString() : null,
            }
          : todo,
      ),
    );

    const res = await ToggleTodoCompletion(id);

    if (!res.success || !res.data) {
      setTodos((current) =>
        current.map((todo) =>
          todo._id === id
            ? {
                ...todo,
                completed: !todo.completed,
                completedAt: !todo.completed
                  ? new Date().toISOString()
                  : null,
              }
            : todo,
        ),
      );
      toast(res.message || "Failed to update todo.", "error");
      return;
    }

    const confirmed = res.data;
    setTodos((current) =>
      current.map((todo) => (todo._id === id ? confirmed : todo)),
    );
  }, [toast]);

  const [showTodoModal, setShowTodoModal] = useState(false);
  const [editingTodo, setEditingTodo] = useState<TodoItem | null>(null);

  const openAddTodoModal = useCallback(() => {
    setEditingTodo(null);
    setShowTodoModal(true);
  }, []);

  // Passed the already-loaded Todo directly — nothing to fetch, so the form
  // has real values on its very first render.
  const openEditTodoModal = useCallback((todo: TodoItem) => {
    setEditingTodo(todo);
    setShowTodoModal(true);
  }, []);

  const closeTodoModal = useCallback(() => {
    setShowTodoModal(false);
    setEditingTodo(null);
  }, []);

  const createTodo = useCallback(async (input: TodoFormPayload) => {
    const res = await CreateTodo(input);

    if (res.success && res.data) {
      setTodos((current) => [res.data as TodoItem, ...current]);
    }

    return res;
  }, []);

  const updateTodo = useCallback(
    async (id: string, input: TodoFormPayload) => {
      const res = await UpdateTodo(id, input);

      if (res.success && res.data) {
        const confirmed = res.data;
        setTodos((current) =>
          current.map((todo) => (todo._id === id ? confirmed : todo)),
        );
      }

      return res;
    },
    [],
  );

  const deleteTodo = useCallback(async (id: string) => {
    const res = await DeleteTodo(id);

    if (res.success) {
      setTodos((current) => current.filter((todo) => todo._id !== id));
    }

    return res;
  }, []);

  return (
    <TodosDataContext.Provider
      value={{
        todos,
        loading,
        refetch,
        toggleCompletion,
        showTodoModal,
        editingTodo,
        openAddTodoModal,
        openEditTodoModal,
        closeTodoModal,
        createTodo,
        updateTodo,
        deleteTodo,
      }}
    >
      {children}
    </TodosDataContext.Provider>
  );
};

export const useTodosData = () => {
  const ctx = useContext(TodosDataContext);
  if (!ctx) {
    throw new Error("useTodosData must be used within TodosDataProvider");
  }
  return ctx;
};
