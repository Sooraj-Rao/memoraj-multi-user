import { toDateInputValue } from "./date-input";

export const WEEKDAYS = [
  { value: 0, label: "Sun", fullLabel: "Sunday" },
  { value: 1, label: "Mon", fullLabel: "Monday" },
  { value: 2, label: "Tue", fullLabel: "Tuesday" },
  { value: 3, label: "Wed", fullLabel: "Wednesday" },
  { value: 4, label: "Thu", fullLabel: "Thursday" },
  { value: 5, label: "Fri", fullLabel: "Friday" },
  { value: 6, label: "Sat", fullLabel: "Saturday" },
] as const;

type RepeatLike = {
  frequency: "daily" | "weekly" | "monthly" | "yearly" | null;
  interval?: number;
  dailyTimes?: string[];
  time?: string | null;
  weekdays?: number[];
  dayOfMonth?: number | null;
  month?: number | null;
  monthDay?: number | null;
  endDate?: string | Date | null;
  timeZone?: string | null;
};

const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

const isValidTimeZone = (timeZone: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format();
    return true;
  } catch {
    return false;
  }
};

const localParts = (date: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
};

// Convert a wall-clock time in a named timezone to an absolute Date.
// Iterating once/twice handles DST transitions without adding a dependency.
const fromLocalParts = (
  parts: {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second?: number;
  },
  timeZone: string,
) => {
  let guess = new Date(
    Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second || 0,
    ),
  );

  for (let i = 0; i < 3; i++) {
    const actual = localParts(guess, timeZone);
    const desiredMs = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second || 0,
    );
    const actualMs = Date.UTC(
      actual.year,
      actual.month - 1,
      actual.day,
      actual.hour,
      actual.minute,
      actual.second,
    );
    guess = new Date(guess.getTime() + (desiredMs - actualMs));
  }

  return guess;
};

const parseStartDate = (value: string | Date, timeZone: string) => {
  if (typeof value === "string") {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      return {
        year: Number(match[1]),
        month: Number(match[2]),
        day: Number(match[3]),
      };
    }
  }

  const parts = localParts(new Date(value), timeZone);
  return { year: parts.year, month: parts.month, day: parts.day };
};

const dateKey = (year: number, month: number, day: number) =>
  `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

const daysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

const candidateFor = (
  dateKeyValue: string,
  time: string,
  timeZone: string,
) => {
  const [year, month, day] = dateKeyValue.split("-").map(Number);
  const [hour, minute] = (time || "09:00").split(":").map(Number);

  return fromLocalParts(
    {
      year,
      month,
      day,
      hour: Number.isFinite(hour) ? hour : 9,
      minute: Number.isFinite(minute) ? minute : 0,
      second: 0,
    },
    timeZone,
  );
};

const compareDatesOnly = (
  a: { year: number; month: number; day: number },
  b: { year: number; month: number; day: number },
) => {
  const am = Date.UTC(a.year, a.month - 1, a.day);
  const bm = Date.UTC(b.year, b.month - 1, b.day);
  return am - bm;
};

export const getNextRepeatOccurrenceDate = (
  repeat: RepeatLike,
  startDateValue: string | Date,
  afterDate = new Date(),
  fallbackTime = "09:00",
): Date | null => {
  if (!repeat.frequency) return null;

  const timeZone =
    repeat.timeZone && isValidTimeZone(repeat.timeZone)
      ? repeat.timeZone
      : "Asia/Kolkata";

  const start = parseStartDate(startDateValue, timeZone);
  const nowParts = localParts(afterDate, timeZone);
  const interval = Math.max(1, Number(repeat.interval) || 1);
  const endDate = repeat.endDate ? new Date(repeat.endDate) : null;

  const makeCandidate = (
    year: number,
    month: number,
    day: number,
    time: string,
  ) => candidateFor(dateKey(year, month, day), time, timeZone);

  if (repeat.frequency === "daily") {
    const times =
      interval === 1
        ? [...(repeat.dailyTimes || [])].sort()
        : [fallbackTime];

    if (times.length === 0) return null;

    const startUtcDay = Date.UTC(start.year, start.month - 1, start.day);
    const nowUtcDay = Date.UTC(
      nowParts.year,
      nowParts.month - 1,
      nowParts.day,
    );

    let dayOffset = Math.max(
      0,
      Math.floor((nowUtcDay - startUtcDay) / 86400000),
    );

    if (interval > 1) {
      dayOffset += (interval - (dayOffset % interval)) % interval;
    }

    for (let i = 0; i < 2; i++) {
      const day = new Date(startUtcDay + (dayOffset + i * interval) * 86400000);
      const y = day.getUTCFullYear();
      const m = day.getUTCMonth() + 1;
      const d = day.getUTCDate();

      for (const time of times) {
        const candidate = makeCandidate(y, m, d, time);
        if (candidate > afterDate && compareDatesOnly({ year: y, month: m, day: d }, start) >= 0) {
          if (!endDate || candidate <= endDate) return candidate;
        }
      }
    }

    return null;
  }

  if (repeat.frequency === "weekly") {
    const days = [...(repeat.weekdays || [])].sort((a, b) => a - b);
    if (days.length === 0) return null;

    const startDay = new Date(Date.UTC(start.year, start.month - 1, start.day));
    const nowDay = new Date(Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day));

    for (let offset = 0; offset < 7 * (interval + 2); offset++) {
      const candidateDay = addDays(startDay, offset);
      if (candidateDay < nowDay) continue;

      const weeksSinceStart = Math.floor(offset / 7);
      if (weeksSinceStart % interval !== 0) continue;
      if (!days.includes(candidateDay.getUTCDay())) continue;

      const candidate = makeCandidate(
        candidateDay.getUTCFullYear(),
        candidateDay.getUTCMonth() + 1,
        candidateDay.getUTCDate(),
        repeat.time || fallbackTime,
      );

      if (candidate > afterDate && (!endDate || candidate <= endDate)) return candidate;
    }

    return null;
  }

  if (repeat.frequency === "monthly") {
    const targetDay = Math.min(31, Math.max(1, repeat.dayOfMonth || start.day));
    const startMonthIndex = start.year * 12 + (start.month - 1);
    const nowMonthIndex = nowParts.year * 12 + (nowParts.month - 1);
    let monthOffset = Math.max(0, nowMonthIndex - startMonthIndex);

    monthOffset += (interval - (monthOffset % interval)) % interval;

    for (let i = 0; i < 3; i++) {
      const monthIndex = startMonthIndex + monthOffset + i * interval;
      const year = Math.floor(monthIndex / 12);
      const month = (monthIndex % 12) + 1;
      const day = Math.min(targetDay, daysInMonth(year, month));
      const candidate = makeCandidate(
        year,
        month,
        day,
        repeat.time || fallbackTime,
      );

      if (candidate > afterDate && (!endDate || candidate <= endDate)) return candidate;
    }

    return null;
  }

  const targetMonth = Math.min(12, Math.max(1, repeat.month || start.month));
  const targetDay = Math.min(31, Math.max(1, repeat.monthDay || start.day));
  const firstYear = start.year;

  const yearOffset = Math.max(0, Math.ceil((nowParts.year - firstYear) / interval));
  const year = firstYear + yearOffset * interval;

  for (let i = 0; i < 3; i++) {
    const candidateYear = year + i * interval;
    const day = Math.min(targetDay, daysInMonth(candidateYear, targetMonth));
    const candidate = makeCandidate(
      candidateYear,
      targetMonth,
      day,
      repeat.time || fallbackTime,
    );

    if (candidate > afterDate && (!endDate || candidate <= endDate)) return candidate;
  }

  return null;
};

export const getRepeatNextOccurrences = (
  repeat: RepeatLike,
  startDateValue: string,
  afterDate = new Date(),
  count = 3,
  fallbackTime = "09:00",
): Date[] => {
  const occurrences: Date[] = [];
  let cursor = afterDate;

  for (let i = 0; i < count; i++) {
    const next = getNextRepeatOccurrenceDate(
      repeat,
      startDateValue,
      cursor,
      fallbackTime,
    );

    if (!next) break;

    occurrences.push(next);
    cursor = next;
  }

  return occurrences;
};

// Kept for the existing form preview.
export const getRepeatNextOccurrence = (
  repeat: RepeatLike,
  startDateValue: string,
): string | null => {
  const next = getNextRepeatOccurrenceDate(repeat, startDateValue, new Date());
  return next ? toDateInputValue(next) : null;
};
