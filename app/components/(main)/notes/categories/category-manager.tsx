"use client";

import { useState } from "react";
import { Check, Edit2, Loader2, Plus, Trash, X } from "lucide-react";

import {
  AddCategory,
  DeleteEmptyCategory,
  RenameCategory,
  type CategoryItem,
} from "@/app/actions/(main)/notes/categories/category";
import { useToast } from "@/app/components/shared/ui/toast";
import { useAppData } from "@/app/context/app-data-context";

type CategoryManagerProps = {
  categories: CategoryItem[];
  onClose?: () => void;
  onChanged: () => Promise<void>;
  embedded?: boolean;
};

const CategoryManager = ({
  categories,
  onClose,
  onChanged,
  embedded = false,
}: CategoryManagerProps) => {
  const toast = useToast();
  const { data } = useAppData();

  const [newName, setNewName] = useState("");
  const [loading, setLoading] = useState("");
  const [renamingSlug, setRenamingSlug] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  /**

Categories currently used by notes/items.

We derive this from data instead of storing it in state.

This avoids the useEffect -> setState -> useEffect loop

that existed in the original implementation.
*/
  const usedCategories = new Set(
    data
      .map((item) => item.category)
      .filter((category): category is string => Boolean(category)),
  );

  /**

Add category
*/
  const handleAdd = async () => {
    const trimmed = newName.trim();

    if (!trimmed || loading) return;

    setLoading("add");

    try {
      const res = await AddCategory(trimmed);

      toast(res.message, res.success ? "success" : "error");

      if (res.success) {
        setNewName("");
        await onChanged();
      }
    } catch {
      toast("Failed to add category", "error");
    } finally {
      setLoading("");
    }
  };

  /**

Start renaming
*/
  const startRename = (cat: CategoryItem) => {
    if (loading) return;

    setRenamingSlug(cat.slug);
    setRenameValue(cat.name);
  };

  /**

Cancel rename
*/
  const cancelRename = () => {
    if (loading === "update") return;

    setRenamingSlug(null);
    setRenameValue("");
  };

  /**

Rename category
*/
  const handleRename = async (currentName: string) => {
    const trimmed = renameValue.trim();

    if (!trimmed || loading) return;

    // Don't make a request if the name hasn't changed.
    if (trimmed === currentName.trim()) {
      cancelRename();
      return;
    }

    setLoading("update");

    try {
      const res = await RenameCategory(currentName, trimmed);

      toast(res.message, res.success ? "success" : "error");

      if (res.success) {
        setRenamingSlug(null);
        setRenameValue("");

        await onChanged();
      }
    } catch {
      toast("Failed to rename category", "error");
    } finally {
      setLoading("");
    }
  };

  /**

Delete category

Only unused categories are rendered with a delete button.
*/
  const handleDelete = async (name: string) => {
    if (loading) return;

    setLoading(`delete:${name}`);

    try {
      const res = await DeleteEmptyCategory(name);

      toast(res.message, res.success ? "success" : "error");

      if (res.success) {
        await onChanged();
      }
    } catch {
      toast("Failed to delete category", "error");
    } finally {
      setLoading("");
    }
  };

  const content = (
    <>
      {/* Header */}
      {!embedded && (
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">
              Manage categories
            </h2>

            <p className="mt-1 text-xs text-zinc-500">
              Add or rename your categories
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-500 transition-colors active:bg-zinc-800 active:text-white sm:hover:bg-zinc-800 sm:hover:text-white"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* Categories */}
      <div className="mb-5 space-y-2">
        {categories.map((cat) => {
          const isRenaming = renamingSlug === cat.slug;
          const isUpdating = loading === "update";
          const isDeleting = loading === `delete:${cat.name}`;

          return (
            <div
              key={cat.slug}
              className={`
            flex min-h-12 items-center gap-2 rounded-xl border px-3
            transition-colors
            ${
              isRenaming
                ? "border-zinc-700 bg-zinc-900"
                : "border-zinc-900 bg-zinc-900/80 active:bg-zinc-800/80"
            }
          `}
            >
              {isRenaming ? (
                <>
                  {/* Rename input */}
                  <input
                    autoFocus
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        handleRename(cat.name);
                      }

                      if (e.key === "Escape") {
                        cancelRename();
                      }
                    }}
                    disabled={isUpdating}
                    className="min-w-0 flex-1 bg-transparent py-2 text-sm text-white outline-none placeholder:text-zinc-600 disabled:opacity-50"
                  />

                  {/* Rename actions */}
                  {isUpdating ? (
                    <Loader2
                      size={17}
                      className="mr-1 shrink-0 animate-spin text-zinc-500"
                    />
                  ) : (
                    <div className="flex shrink-0 items-center gap-1">
                      {/* Cancel */}
                      <button
                        type="button"
                        onClick={cancelRename}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 transition-colors active:bg-zinc-800 active:text-zinc-200 sm:hover:bg-zinc-800 sm:hover:text-zinc-200"
                        aria-label="Cancel rename"
                      >
                        <X size={17} />
                      </button>

                      {/* Save */}
                      <button
                        type="button"
                        onClick={() => handleRename(cat.name)}
                        disabled={!renameValue.trim()}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-emerald-500 transition-colors active:bg-emerald-500/10 active:text-emerald-400 sm:hover:bg-emerald-500/10 sm:hover:text-emerald-400 disabled:cursor-not-allowed disabled:opacity-30"
                        aria-label="Save rename"
                      >
                        <Check size={17} />
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  {/* Category name */}
                  <button
                    type="button"
                    onClick={() => startRename(cat)}
                    disabled={Boolean(loading)}
                    className="min-w-0 flex-1 truncate py-3 text-left text-sm text-zinc-200 transition-colors active:text-white sm:hover:text-white disabled:cursor-not-allowed"
                  >
                    {cat.name}
                  </button>

                  {/* Edit */}
                  <button
                    type="button"
                    onClick={() => startRename(cat)}
                    disabled={Boolean(loading)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-colors active:bg-zinc-800 active:text-zinc-200 sm:hover:bg-zinc-800 sm:hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label={`Rename ${cat.name}`}
                  >
                    <Edit2 size={15} />
                  </button>

                  {/* Delete */}
                  {!usedCategories.has(cat.name) && (
                    <button
                      type="button"
                      onClick={() => handleDelete(cat.name)}
                      disabled={Boolean(loading)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-red-600 transition-colors active:bg-red-500/10 active:text-red-500 sm:hover:bg-red-500/10 sm:hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label={`Delete ${cat.name}`}
                    >
                      {isDeleting ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Trash size={15} />
                      )}
                    </button>
                  )}
                </>
              )}
            </div>
          );
        })}

        {/* Empty state */}
        {categories.length === 0 && (
          <div className="rounded-xl border border-dashed border-zinc-800 px-4 py-7 text-center">
            <p className="text-sm text-zinc-500">No categories yet</p>

            <p className="mt-1 text-xs text-zinc-600">
              Add your first category below
            </p>
          </div>
        )}
      </div>

      {/* Add category */}
      <div className="border-t border-zinc-900 pt-4">
        <div className="flex gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                handleAdd();
              }
            }}
            placeholder="New category name"
            disabled={loading === "add"}
            className="min-w-0 flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-3 text-sm text-white outline-none transition-colors placeholder:text-zinc-600 focus:border-zinc-600 disabled:opacity-50"
          />

          <button
            type="button"
            onClick={handleAdd}
            disabled={loading === "add" || !newName.trim()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white transition-colors active:bg-blue-500 sm:hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Add category"
          >
            {loading === "add" ? (
              <Loader2 size={17} className="animate-spin" />
            ) : (
              <Plus size={18} />
            )}
          </button>
        </div>
      </div>
    </>
  );

  {
    /* Embedded */
  }
  if (embedded) {
    return <div className="pt-1">{content}</div>;
  }

  {
    /* Mobile bottom sheet / Desktop modal */
  }
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="
max-h-[85dvh]
w-full
overflow-y-auto
rounded-t-2xl
border
border-zinc-800
bg-zinc-950
p-4
pb-[max(1rem,env(safe-area-inset-bottom))]
shadow-2xl
sm:max-w-sm
sm:rounded-2xl
sm:p-5
"
        onClick={(e) => e.stopPropagation()}
      >
        {content}
      </div>
    </div>
  );
};

export default CategoryManager;
