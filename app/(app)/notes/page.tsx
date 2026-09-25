"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Brain, Menu, Notebook, NotebookText, Plus } from "lucide-react";

import { useAppData } from "@/app/context/app-data-context";
import SettingsPanel from "@/app/components/(main)/notes/settings/settings";
import { CategoryGridSkeleton } from "@/app/components/(main)/notes/ui/skeletons";
import PinnedNotes from "@/app/components/(main)/notes/main/pinned-notes";
import CategoryGrid from "@/app/components/(main)/notes/categories/category-grid";
import ReminderList from "@/app/components/(main)/notes/reminders/reminder-list";

const Page = () => {
  const {
    data,
    categories,
    loading,
    refetch,
    openAddModal,
    showAddModal,
    question,
  } = useAppData();
  const [showSettings, setShowSettings] = useState(false);

  const categoriesWithCounts = categories.map((cat) => ({
    ...cat,
    count: data.filter((item) => (item.category || "Notes") === cat.name)
      .length,
  }));

  return (
    <>
      <div className="m-1  ">
        <header className=" flex justify-between sticky bg-zinc-950 top-0 left-0  border-b border-zinc-900  p-2">
          <div className=" flex items-center gap-1">
            <Link
              href="/"
              aria-label="Back to home"
              className="mr-1 rounded-lg p-1 text-zinc-500 transition hover:bg-zinc-900 hover:text-white"
            >
              <ArrowLeft size={16} />
            </Link>
            <NotebookText size={16} className=" text-cyan-600" />
            <span className="   text-cyan-200">Notes</span>
          </div>
          <button onClick={() => setShowSettings(true)}>
            <Menu className=" text-zinc-400" />
          </button>
        </header>
        {showSettings && (
          <SettingsPanel
            categories={categories}
            onClose={() => setShowSettings(false)}
            onChanged={refetch}
          />
        )}

        <div className="w-full">
          {loading ? (
            <CategoryGridSkeleton />
          ) : (
            <>
              <PinnedNotes notes={data} />
              <CategoryGrid categories={categoriesWithCounts} />

              <ReminderList
                reminders={data
                  .filter((item) => item.reminderAt && !item.reminderSent)
                  .sort(
                    (a, b) =>
                      new Date(a.reminderAt!).getTime() -
                      new Date(b.reminderAt!).getTime(),
                  )}
              />
            </>
          )}
        </div>
      </div>
      {(!showAddModal || !question) && (
        <button
          type="button"
          aria-label="Add note"
          className="fixed bottom-5 sm:bottom-10 gap-2 scale-150  rounded-lg flex items-center sm:left-[66%] left-[85%] backdrop-blur-2xl  -translate-x-1/2 z-40 cursor-pointer  bg-zinc-800 p-2 text-zinc-300 transition hover:bg-zinc-700 hover:text-white"
          onClick={() => openAddModal("Notes")}
        >
          <Plus size={14} />
        </button>
      )}
    </>
  );
};

export default Page;
