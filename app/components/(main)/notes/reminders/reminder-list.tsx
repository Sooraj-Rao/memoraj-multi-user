"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

import { Bell, CalendarClock, ChevronRight, ArrowUpDown } from "lucide-react";
import { type DataItem } from "../main/data-card";
import { slugify } from "@/app/lib/(main)/notes/helpers/slug";


type ReminderListProps = {
  reminders: DataItem[];
};

const getReminderStatus = (date: Date) => {
  const now = new Date();
  const diff = date.getTime() - now.getTime();

  if (diff <= 0) return "Due now";

  const minutes = Math.round(diff / 60000);
  if (minutes < 60) return `In ${minutes} min`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `In ${hours} hr`;

  const days = Math.round(hours / 24);
  if (days === 1) return "Tomorrow";
  if (days < 7) return `In ${days} days`;

  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
};

const formatReminderDate = (date: Date) =>
  date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

const ReminderList = ({ reminders }: ReminderListProps) => {
  const [sortOldestFirst, setSortOldestFirst] = useState(false);

  const sortedReminders = useMemo(
    () =>
      [...reminders].sort((a, b) => {
        const aTime = new Date(a.reminderAt!).getTime();
        const bTime = new Date(b.reminderAt!).getTime();

        return sortOldestFirst ? aTime - bTime : bTime - aTime;
      }),
    [reminders, sortOldestFirst],
  );

  if (reminders.length === 0) return null;

  return (
    <section className="mx-2 mt-7 mb-10">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400">
            <Bell size={14} />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-300">Reminders</h2>
            <p className="text-[11px] text-zinc-600">
              {reminders.length} active{" "}
              {reminders.length === 1 ? "reminder" : "reminders"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSortOldestFirst((current) => !current)}
          title={
            sortOldestFirst ? "Showing earliest first" : "Showing latest first"
          }
          aria-label={
            sortOldestFirst ? "Showing earliest first" : "Showing latest first"
          }
          className="flex h-7 items-center gap-1.5 rounded-lg px-2 text-[11px] font-medium text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-300"
        >
          <ArrowUpDown size={14} />
          <span>{sortOldestFirst ? "Earliest" : "Latest"}</span>
        </button>
      </div>

      <div className="space-y-2 pb-8">
        {sortedReminders.map((item) => {
          const reminderDate = new Date(item.reminderAt!);
          const category = item.category || "Notes";
          const status = getReminderStatus(reminderDate);

          return (
            <Link
              key={item._id}
              href={`/notes/category/${slugify(category)}?note=${encodeURIComponent(item._id)}&to=home`}
              className="group flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 px-3.5 py-3 transition hover:border-zinc-700 hover:bg-zinc-900 active:scale-[0.99]"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-amber-400">
                <CalendarClock size={16} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-zinc-200">
                  {item.name || "Untitled"}
                </p>
                <div className="mt-1 flex min-w-0 items-center gap-2 text-[11px]">
                  <span className="shrink-0 font-medium text-amber-400">
                    {status}
                  </span>
                  <span className="truncate text-zinc-600">{category}</span>
                </div>
              </div>

              <div className="hidden shrink-0 text-right sm:block">
                <p className="text-[11px] text-zinc-500">
                  {formatReminderDate(reminderDate)}
                </p>
              </div>

              <ChevronRight
                size={15}
                className="shrink-0 text-zinc-700 transition group-hover:text-zinc-400"
              />
            </Link>
          );
        })}
      </div>
    </section>
  );
};

export default ReminderList;
