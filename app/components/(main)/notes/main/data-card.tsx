"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  Heart,
  Paperclip,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";

import NoteDetailModal from "./note-detail-modal";
import { getTagAccent } from "@/app/lib/(main)/notes/colors/accent-color";
import capitalizeFirstWord from "@/app/lib/(main)/notes/helpers/slug";
import { type Attachment } from "@/app/actions/(main)/notes/attachments/attachments";

export type DataItem = {
  _id: string;
  name: string;
  favorite: number | null;
  createdAt?: string;
  updatedAt?: string;
  desc: string;
  tags: string[];
  category?: string;
  attachments?: Attachment[];
  reminderAt: string | null;
  reminderSent: boolean;
};

type DataCardProps = {
  fetchDatas: () => Promise<void>;
  data: DataItem[];
  alltags: string[];
  categories?: string[];
  showAdvancedFilters?: boolean;
  onEdit: (item: DataItem) => void;
  initialSelectedItemId?: string | null;
  onSelectedItemChange?: (id: string | null) => void;
};

const DataCardInfo = ({
  fetchDatas,
  data,
  onEdit,
  alltags,
  categories = [],
  showAdvancedFilters = false,
  initialSelectedItemId,
  onSelectedItemChange,
}: DataCardProps) => {
  const [selectedItemId, setSelectedItemId] = useState(
    initialSelectedItemId || ""
  );

  const [selectedCategory, setSelectedCategory] = useState<string | null>(
    null
  );
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "favorite">("all");
  const [search, setSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const [specialFilter, setSpecialFilter] = useState<
    "all" | "reminder" | "attachments"
  >("all");

  const [sort, setSort] = useState<"recent" | "oldest" | "title">("recent");

  useEffect(() => {
    setSelectedItemId(initialSelectedItemId || "");
  }, [initialSelectedItemId]);

  const filteredData = useMemo(() => {
    let result = [...data];

    // SEARCH
    const query = search.trim().toLowerCase();

    if (query) {
      result = result.filter((item) =>
        [
          item.name,
          item.desc,
          item.category,
          ...(item.tags || []),
        ]
          .filter(Boolean)
          .some((value) =>
            value!.toLowerCase().includes(query)
          )
      );
    }

    // FAVORITES
    if (filter === "favorite") {
      result = result.filter((item) => item.favorite !== null);
    }

    // CATEGORY
    if (selectedCategory) {
      result = result.filter(
        (item) =>
          (item.category || "Notes")
            .trim()
            .toLowerCase() ===
          selectedCategory.trim().toLowerCase()
      );
    }

    // TAG
    if (selectedTag) {
      result = result.filter((item) =>
        item.tags?.some(
          (tag) =>
            tag.trim().toLowerCase() ===
            selectedTag.trim().toLowerCase()
        )
      );
    }

    // REMINDER
    if (specialFilter === "reminder") {
      result = result.filter((item) => Boolean(item.reminderAt));
    }

    // ATTACHMENTS
    if (specialFilter === "attachments") {
      result = result.filter(
        (item) => (item.attachments?.length || 0) > 0
      );
    }

    // SORT
    result.sort((a, b) => {
      if (sort === "title") {
        return (a.name || "").localeCompare(b.name || "");
      }

      const aDate = new Date(
        sort === "recent"
          ? a.updatedAt || a.createdAt || 0
          : a.createdAt || 0
      ).getTime();

      const bDate = new Date(
        sort === "recent"
          ? b.updatedAt || b.createdAt || 0
          : b.createdAt || 0
      ).getTime();

      return sort === "oldest"
        ? aDate - bDate
        : bDate - aDate;
    });

    return result;
  }, [
    data,
    filter,
    selectedCategory,
    selectedTag,
    search,
    specialFilter,
    sort,
  ]);

  const clearFilters = () => {
    setFilter("all");
    setSelectedCategory(null);
    setSelectedTag(null);
    setSearch("");
    setSpecialFilter("all");
    setSort("recent");
  };

  const hasActiveFilters =
    Boolean(search.trim()) ||
    filter === "favorite" ||
    Boolean(selectedCategory) ||
    Boolean(selectedTag) ||
    specialFilter !== "all" ||
    sort !== "recent";

  const openNote = (id: string) => {
    setSelectedItemId(id);
    onSelectedItemChange?.(id);
  };

  const closeNote = () => {
    setSelectedItemId("");
    onSelectedItemChange?.(null);
  };

  const selectedItem = data.find(
    (item) => item._id === selectedItemId
  );

  // Remove duplicate tags caused by different casing / whitespace
  const uniqueTags = Array.from(
    new Map(
      (alltags || [])
        .filter((tag) => tag?.trim())
        .map((tag) => [
          tag.trim().toLowerCase(),
          tag.trim(),
        ])
    ).values()
  );

  return (
    <div className="mx-2 scrollbar-none">
      <div className="mb-4">

        {/* SEARCH + FILTER BUTTON */}
        {showAdvancedFilters && (
          <div className="mb-2 flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-600"
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notes..."
                className="h-9 w-full rounded-lg border border-zinc-800 bg-zinc-900 pl-9 pr-3 text-xs text-zinc-200 outline-none placeholder:text-zinc-600 focus:border-zinc-700"
              />
            </div>

            <button
              type="button"
              onClick={() =>
                setShowFilters((value) => !value)
              }
              className={`flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs transition ${
                showFilters || hasActiveFilters
                  ? "border-zinc-600 bg-zinc-800 text-white"
                  : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
              }`}
            >
              <SlidersHorizontal size={14} />
              Filters
            </button>
          </div>
        )}

        {/* MAIN FILTERS */}
        {(!showAdvancedFilters || showFilters) && (
          <>
            <div className="flex  items-center gap-1.5 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden">

              {/* ALL */}
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`h-8 shrink-0 rounded-lg px-3 text-xs font-medium transition ${
                  filter === "all"
                    ? "bg-white text-black"
                    : "bg-zinc-900 text-zinc-400 hover:text-white"
                }`}
              >
                All
              </button>

              {/* FAVORITES */}
              <button
                type="button"
                onClick={() =>
                  setFilter(
                    filter === "favorite"
                      ? "all"
                      : "favorite"
                  )
                }
                className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition ${
                  filter === "favorite"
                    ? "bg-pink-700 text-white"
                    : "bg-zinc-900 text-zinc-400 hover:text-white"
                }`}
              >
                <Heart
                  size={13}
                  fill="currentColor"
                />
                Favorites
              </button>

              {/* CATEGORY */}
              {showAdvancedFilters &&
                categories.length > 0 && (
                  <select
                    value={selectedCategory || ""}
                    onChange={(e) =>
                      setSelectedCategory(
                        e.target.value || null
                      )
                    }
                    className="h-8 max-w-32 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 text-xs text-zinc-400 outline-none"
                  >
                    <option value="">
                      All categories
                    </option>

                    {categories.map((category) => (
                      <option
                        key={category}
                        value={category}
                      >
                        {category}
                      </option>
                    ))}
                  </select>
                )}

              {/* REMINDERS + ATTACHMENTS */}
              {showAdvancedFilters && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setSpecialFilter(
                        specialFilter === "reminder"
                          ? "all"
                          : "reminder"
                      )
                    }
                    className={`flex h-8 shrink-0 items-center gap-1 rounded-lg border px-3 text-xs transition ${
                      specialFilter === "reminder"
                        ? "border-zinc-300 bg-zinc-700 text-white"
                        : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
                    }`}
                  >
                    Reminders
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setSpecialFilter(
                        specialFilter === "attachments"
                          ? "all"
                          : "attachments"
                      )
                    }
                    className={`flex h-8 shrink-0 items-center gap-1 rounded-lg border px-3 text-xs transition ${
                      specialFilter === "attachments"
                        ? "border-zinc-300 bg-zinc-700 text-white"
                        : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
                    }`}
                  >
                    <Paperclip size={12} />
                    Attachments
                  </button>
                </>
              )}

              {/* SORT */}
              <select
                value={sort}
                onChange={(e) =>
                  setSort(
                    e.target.value as typeof sort
                  )
                }
                className="h-8 shrink-0 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 text-xs text-zinc-400 outline-none"
              >
                <option value="recent">
                  Recently updated
                </option>

                <option value="oldest">
                  Oldest created
                </option>

                <option value="title">
                  Title A–Z
                </option>
              </select>

              {/* CLEAR */}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="flex h-8 shrink-0 items-center gap-1 px-1 text-xs text-zinc-500 hover:text-white"
                >
                  <X size={14} />
                  Clear
                </button>
              )}
            </div>

            {/* TAGS — SEPARATE + ONLY WHEN FILTERS OPEN */}
            {showAdvancedFilters && showFilters && (
              <div className="mt-3 border-t border-zinc-900 pt-3">
                <div className="mb-2 flex items-center justify-between px-0.5">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-600">
                    Tags
                  </p>

                  {selectedTag && (
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedTag(null)
                      }
                      className="text-[10px] text-zinc-600 hover:text-white"
                    >
                      Clear tag
                    </button>
                  )}
                </div>

                <div className="flex  scrollbar-none [&::-webkit-scrollbar]:hidden overflow-x-scroll gap-1.5">
                  {uniqueTags.map((tag) => {
                    const active =
                      selectedTag
                        ?.trim()
                        .toLowerCase() ===
                      tag.toLowerCase();

                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setSelectedTag(
                            active ? null : tag
                          )
                        }
                        className={`h-8 rounded-lg border px-3 text-xs font-medium capitalize transition ${
                          active
                            ? "border-zinc-300 bg-zinc-700 text-zinc-100"
                            : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-800"
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {/* COUNT */}
        <div className="mt-2 flex items-center justify-between px-0.5">
          <p className="text-[11px] text-zinc-600">
            {filteredData.length}{" "}
            {filteredData.length === 1
              ? "note"
              : "notes"}
          </p>

          {showAdvancedFilters &&
            !showFilters &&
            !hasActiveFilters && (
              <p className="text-[11px] text-zinc-700">
                Use Filters for more
              </p>
            )}
        </div>
      </div>

      {/* NOTES */}
      {filteredData.length > 0 ? (
        <div className="grid grid-cols-2 gap-2">
          {filteredData.map((item) => {
            const tagAccent =
              getTagAccent(item.name);

            return (
              <button
                key={item._id}
                type="button"
                onClick={() =>
                  openNote(item._id)
                }
                className={`group relative min-w-0 cursor-pointer overflow-hidden rounded-md border transition-all active:scale-[0.98]
                  bg-gradient-to-l from-gray-500/30 via-black to-gray-500/20
                  ${tagAccent.soft}
                  ${tagAccent.softBorder}
                  ${tagAccent.text}`}
              >
                <div className="flex min-h-9 items-center justify-center px-2 py-1.5">
                  <span
                    className={`min-w-0 truncate text-xs sm:text-[13px] ${
                      item.favorite !== null
                        ? `bg-[length:200%_auto] bg-clip-text from-teal-500 text-transparent via-pink-500 to-white bg-gradient-to-r animate-[shimmer_1s_ease-in-out_infinite]`
                        : "text-zinc-100"
                    }`}
                  >
                    {capitalizeFirstWord(
                      item.name
                    ) || "Untitled"}
                  </span>

                  {item.favorite !== null && (
                    <Heart
                      size={10}
                      fill="currentColor"
                      className="absolute right-1 top-1 text-pink-400"
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="flex min-h-44 flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-900/40 px-5 text-center">
          <div className="mb-2 rounded-full bg-zinc-900 p-3">
            <Search
              size={19}
              className="text-zinc-600"
            />
          </div>

          <h3 className="text-sm font-medium text-zinc-300">
            No items found
          </h3>

          <p className="mt-1 text-xs text-zinc-600">
            Try another filter.
          </p>
        </div>
      )}

      {selectedItem && (
        <NoteDetailModal
          item={selectedItem}
          onClose={closeNote}
          fetchDatas={fetchDatas}
          onEdit={(item) => {
            closeNote();
            onEdit(item);
          }}
        />
      )}
    </div>
  );
};

export default DataCardInfo;