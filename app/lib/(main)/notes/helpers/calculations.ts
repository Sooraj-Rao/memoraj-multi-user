import { ExtractedRecord } from "../ai/gemini/generation/extraction";
import { YearFilter } from "../ai/gemini/utils/question-intent";

export type DeterministicAnswer = {
  answer: string;
  usedNoteIds: string[];
};

const yearOf = (isoDate: string): number => new Date(isoDate).getFullYear();

const mostCommonCurrency = (records: ExtractedRecord[]): string | null => {
  const counts = new Map<string, number>();
  for (const r of records) {
    if (r.currencySymbol) {
      counts.set(r.currencySymbol, (counts.get(r.currencySymbol) ?? 0) + 1);
    }
  }
  let best: string | null = null;
  let bestCount = 0;
  for (const [symbol, count] of counts) {
    if (count > bestCount) {
      best = symbol;
      bestCount = count;
    }
  }
  return best;
};

export const computeSum = (
  records: ExtractedRecord[],
  yearFilter: YearFilter,
): DeterministicAnswer | null => {
  const matching = records.filter((r) => {
    if (r.amount === null) return false;
    if (yearFilter) {
      return r.date !== null && yearOf(r.date) === yearFilter.year;
    }
    return true;
  });

  if (matching.length === 0) return null;

  const total = matching.reduce((sum, r) => sum + (r.amount ?? 0), 0);
  const currencySymbol = mostCommonCurrency(matching) ?? "₹";
  const formattedTotal = total.toLocaleString("en-IN");
  const period = yearFilter ? ` in ${yearFilter.year}` : " till date";
  const recordWord = matching.length === 1 ? "record" : "records";

  return {
    answer: `You've spent ${currencySymbol}${formattedTotal}${period}, based on ${matching.length} ${recordWord} in your notes.`,
    usedNoteIds: Array.from(new Set(matching.map((r) => r.noteId))),
  };
};

export const computeLast = (
  records: ExtractedRecord[],
  yearFilter: YearFilter,
): DeterministicAnswer | null => {
  const matching = records.filter((r) => {
    if (r.date === null) return false;
    if (yearFilter) return yearOf(r.date) === yearFilter.year;
    return true;
  });

  if (matching.length === 0) return null;

  const mostRecent = matching.reduce((latest, current) =>
    new Date(current.date as string) > new Date(latest.date as string)
      ? current
      : latest,
  );

  const formattedDate = new Date(mostRecent.date as string).toLocaleDateString(
    "en-IN",
    {
      day: "numeric",
      month: "long",
      year: "numeric",
    },
  );

  const descriptionSuffix = mostRecent.description
    ? ` — ${mostRecent.description}`
    : "";

  return {
    answer: `${formattedDate}${descriptionSuffix}, based on your notes.`,
    usedNoteIds: [mostRecent.noteId],
  };
};
