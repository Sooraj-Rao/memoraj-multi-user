import { Type } from "@google/genai";
import { generateContentWithFallback } from "./call-gemini";

export type ExtractedRecord = {
  noteId: string;
  date: string | null;
  amount: number | null;
  currencySymbol: string | null;
  description: string;
};

const EXTRACTION_SYSTEM_INSTRUCTION = `You extract structured data from a user's personal notes. You will be given several notes, each with an ID.

Notes contain valued/monetary entries written tersely, in two common shapes:

1. Dated log entries, one per line, e.g.:
"30 Jul 25 - 2.5k (stalling & service)"
"16 Apr 26 - 300 (bulb)"

2. Undated cost lists — several separate items/amounts under one note, with no date on each line, e.g.:
"Toxic movie: 950 + 1k popcorn"
"Food: 210"
"Bku movie: 250"
"Petrol: 300"
Each of these is still a SEPARATE record (four records here, one per item) even though none of them has its own date — use the note's own creation date as context only, do not invent a per-line date that isn't written.

For EVERY such item you find, in either shape, across all the given notes, output one record with:
- noteId: the ID of the note it came from (copy exactly as given)
- date: the entry's date in strict ISO 8601 "YYYY-MM-DD" format ONLY if a specific date is actually written on or clearly tied to that line. Otherwise null — do not substitute the note's creation date or guess. Two-digit years like "25" or "26" mean 2025 / 2026.
- amount: the numeric value with shorthand expanded (e.g. "2.5k" -> 2500, "6.7k" -> 6700) and no currency symbols, commas, or units — just a plain number. If a line has two amounts joined together (e.g. "950 + 1k popcorn"), split them into separate records, not one combined figure.
- currencySymbol: the currency symbol/code if one appears near the amount anywhere in the note (e.g. "₹", "$"), otherwise null.
- description: a short (few words) description of what the entry is, taken from the note's own wording.

Do NOT skip an item just because it lacks a per-line date — an undated cost item is still a valid record with date: null. Only skip content that isn't a valued/monetary item at all (a saved website, an app name, a gift idea with no cost, a general thought) — that should simply produce no records. Do not invent amounts that are not written.

Return ONLY the structured JSON described by the schema. Do not include any records you are not confident about.`;

const RECORD_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    records: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          noteId: { type: Type.STRING },
          date: {
            type: Type.STRING,
            nullable: true,
            description:
              'ISO 8601 "YYYY-MM-DD" date, or null if not determinable.',
          },
          amount: {
            type: Type.NUMBER,
            nullable: true,
            description:
              "Plain numeric amount with shorthand expanded, or null.",
          },
          currencySymbol: { type: Type.STRING, nullable: true },
          description: { type: Type.STRING },
        },
        required: ["noteId", "description"],
      },
    },
  },
  required: ["records"],
} as const;

const formatNoteForExtraction = (note: {
  _id: string;
  name?: string;
  desc?: string;
  createdAt?: string;
}): string =>
  [
    `Note ID: ${note._id}`,
    `Title: ${note.name || "Untitled"}`,
    note.createdAt
      ? `Note created: ${new Date(note.createdAt).toDateString()}`
      : undefined,
    `Content:\n${note.desc || ""}`,
  ]
    .filter(Boolean)
    .join("\n");

export const extractRecords = async (
  notes: Array<{
    _id: string;
    name?: string;
    desc?: string;
    createdAt?: string;
  }>,
): Promise<ExtractedRecord[]> => {
  if (notes.length === 0) return [];

  try {
    const notesBlock = notes
      .map((n, i) => `--- Note ${i + 1} ---\n${formatNoteForExtraction(n)}`)
      .join("\n\n");

    const response = await generateContentWithFallback({
      contents: notesBlock,
      config: {
        systemInstruction: EXTRACTION_SYSTEM_INSTRUCTION,
        temperature: 0,
        responseMimeType: "application/json",
        responseSchema: RECORD_SCHEMA,
      },
    });

    if (!response) return [];

    const text = response.text?.trim();
    if (!text) return [];

    const parsed = JSON.parse(text) as { records?: unknown };
    if (!Array.isArray(parsed.records)) return [];
    const validNoteIds = new Set(notes.map((n) => n._id));

    return parsed.records.filter((r): r is ExtractedRecord => {
      if (typeof r !== "object" || r === null) return false;
      const rec = r as Record<string, unknown>;
      if (typeof rec.noteId !== "string" || !validNoteIds.has(rec.noteId))
        return false;
      if (typeof rec.description !== "string") return false;
      if (rec.date !== null && typeof rec.date !== "string") return false;
      if (rec.amount !== null && typeof rec.amount !== "number") return false;
      if (rec.currencySymbol !== null && typeof rec.currencySymbol !== "string")
        return false;
      if (rec.date && !/^\d{4}-\d{2}-\d{2}$/.test(rec.date as string))
        return false;
      return true;
    });
  } catch (error) {
    console.error("extractRecords failed:", error);
    return [];
  }
};
