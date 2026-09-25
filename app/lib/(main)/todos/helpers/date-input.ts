// Local (not UTC) date/time <-> <input type="date"|"time"> string conversion.
// Using local getFullYear/getMonth/getDate (rather than toISOString, which is
// UTC and can shift the calendar day) keeps what the user picks in sync with
// what the input field displays.

const pad = (value: number) => String(value).padStart(2, "0");

export const toDateInputValue = (value: string | Date): string => {
  const date = new Date(value);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}`;
};

export const toTimeInputValue = (value: string | Date): string => {
  const date = new Date(value);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

// Combines a "YYYY-MM-DD" date input value with an optional "HH:mm" time
// input value into an ISO string, or null if no date was given.
export const combineDateAndTimeToISO = (
  dateValue: string,
  timeValue: string,
): string | null => {
  if (!dateValue) return null;

  const time = timeValue || "00:00";
  const date = new Date(`${dateValue}T${time}`);

  if (Number.isNaN(date.getTime())) return null;

  return date.toISOString();
};

export const todayDateInputValue = (): string => toDateInputValue(new Date());
