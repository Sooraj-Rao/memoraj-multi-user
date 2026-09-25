// Simple, calendar-day-based due date helpers for the Todo world.
//
// Deliberately not the same logic as Notes' reminder helpers (see
// reminder-list.tsx), which work in minutes/hours because reminders fire at
// a precise moment. Todos care about which *day* something is due, so this
// buckets by calendar day instead.

export type DueStatus = "overdue" | "today" | "upcoming";

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

export const getDueStatus = (dueDate: string | Date): DueStatus => {
  const due = startOfDay(new Date(dueDate));
  const today = startOfDay(new Date());

  const dayDiff = Math.round(
    (due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (dayDiff < 0) return "overdue";
  if (dayDiff === 0) return "today";
  return "upcoming";
};

export const getDueLabel = (dueDate: string | Date): string => {
  const due = startOfDay(new Date(dueDate));
  const today = startOfDay(new Date());

  const dayDiff = Math.round(
    (due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (dayDiff === 0) return "Today";
  if (dayDiff === 1) return "Tomorrow";
  if (dayDiff === -1) return "Yesterday";
  if (dayDiff < 0) return `${Math.abs(dayDiff)} days overdue`;
  if (dayDiff < 7) return `In ${dayDiff} days`;

  const now = new Date();
  return due.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: due.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
};

// Tailwind classes only — kept here so every Todo surface (card, sections,
// future detail view) agrees on what "overdue" looks like.
export const DUE_STATUS_ACCENT: Record<
  DueStatus,
  { text: string; soft: string }
> = {
  overdue: { text: "text-rose-400", soft: "bg-rose-500/10" },
  today: { text: "text-amber-400", soft: "bg-amber-500/10" },
  upcoming: { text: "text-sky-400", soft: "bg-sky-500/10" },
};
