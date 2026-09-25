export type QuestionIntent = "sum" | "last" | null;

const SUM_PATTERN = /how much|\btotal\b|grand total|sum (of|up)|add up/i;

const LAST_PATTERN =
  /when.*(last|recent)|last time|most recent|when was the last|when did i last/i;

export const detectIntent = (question: string): QuestionIntent => {
  if (LAST_PATTERN.test(question)) return "last";
  if (SUM_PATTERN.test(question)) return "sum";
  return null;
};

export type YearFilter = { year: number } | null;

export const detectYearFilter = (
  question: string,
  now: Date = new Date(),
): YearFilter => {
  const lower = question.toLowerCase();

  if (/\bthis year\b/.test(lower)) {
    return { year: now.getFullYear() };
  }

  if (/\blast year\b/.test(lower)) {
    return { year: now.getFullYear() - 1 };
  }

  const explicitYear = lower.match(/\b(19|20)\d{2}\b/);
  if (explicitYear) {
    return { year: parseInt(explicitYear[0], 10) };
  }

  return null;
};
