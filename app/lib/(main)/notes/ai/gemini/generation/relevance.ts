import { Type } from "@google/genai";
import { generateContentWithFallback } from "./call-gemini";

const RELEVANCE_SYSTEM_INSTRUCTION = `You judge which of a user's notes are actually relevant to their question, before those notes are used to answer it.

You will be given a QUESTION and a list of CANDIDATE notes (each with an ID). The candidates were pre-selected by keyword/embedding similarity, which is an imperfect signal — short, casually-written personal notes often score as "similar" to almost any query just from shared wording, length, or generic phrasing, even when they have nothing to do with what's being asked.

Your job: return only the candidate IDs that a careful, literal reading would actually use to answer the QUESTION — notes that contain information the question is asking about.

Do NOT include a candidate just because it's topically adjacent, shares a tag, mentions a vaguely related word, or was merely retrieved. If the question is about money/expenses, only notes that actually describe a cost, price, or payment are relevant — a note that just happens to share some wording is not. If the question is about a person, place, or topic, only notes that actually discuss that specific person/place/topic are relevant.

When in doubt, leave it out — a shorter, precise list is far better than a padded, loosely-related one.`;

const RELEVANCE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    relevantNoteIds: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "IDs of ONLY the candidate notes that are genuinely relevant to answering the question. Empty array if none are.",
    },
  },
  required: ["relevantNoteIds"],
} as const;

const formatCandidate = (note: {
  _id: string;
  name?: string;
  desc?: string;
}): string =>
  [
    `ID: ${note._id}`,
    `Title: ${note.name || "Untitled"}`,
    `Content: ${note.desc || ""}`,
  ].join("\n");

export const filterNotesRelevantToQuestion = async (
  question: string,
  candidates: Array<{ _id: string; name?: string; desc?: string }>,
): Promise<string[]> => {
  if (candidates.length === 0) return [];

  try {
    const prompt = [
      `QUESTION: ${question}`,
      `CANDIDATE NOTES:\n${candidates.map((c, i) => `--- Candidate ${i + 1} ---\n${formatCandidate(c)}`).join("\n\n")}`,
    ].join("\n\n");

    const response = await generateContentWithFallback({
      contents: prompt,
      config: {
        systemInstruction: RELEVANCE_SYSTEM_INSTRUCTION,
        temperature: 0,
        responseMimeType: "application/json",
        responseSchema: RELEVANCE_SCHEMA,
      },
    });

    if (!response) return candidates.map((c) => c._id);

    const text = response.text?.trim();
    if (!text) return candidates.map((c) => c._id);

    const parsed = JSON.parse(text) as { relevantNoteIds?: unknown };
    if (!Array.isArray(parsed.relevantNoteIds))
      return candidates.map((c) => c._id);

    const validIds = new Set(candidates.map((c) => c._id));
    return parsed.relevantNoteIds.filter(
      (id): id is string => typeof id === "string" && validIds.has(id),
    );
  } catch (error) {
    console.error("filterNotesRelevantToQuestion failed:", error);
    return candidates.map((c) => c._id);
  }
};
