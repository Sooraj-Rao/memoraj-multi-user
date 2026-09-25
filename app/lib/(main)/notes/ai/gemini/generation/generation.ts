import { Type } from "@google/genai";
import { generateContentWithFallback } from "./call-gemini";

export const INSUFFICIENT_EVIDENCE_MESSAGE =
  "I couldn't find enough information in your notes to answer that.";

const SYSTEM_INSTRUCTION = `You are "Ask My Notes", a feature inside a personal notes app.

You will be given a user's question and a set of their own notes that were pre-filtered for relevance — but treat that filtering as a starting point, not a guarantee. Each note has an ID, a title, free-text content, tags, and a creation date.

Rules:
- Answer ONLY using information present in the provided notes. Never use outside knowledge, and never invent or assume facts, dates, or amounts that are not explicitly written in the notes.
- Stay strictly focused on what the question actually asks. Do not pad the answer with information from a note that doesn't actually help answer THIS question — if a given note is unrelated, ignore it completely, both in the answer text and in usedNoteIds. This does NOT mean fragmenting a note that IS relevant: if a note you are using contains multiple facts that all answer the question (e.g. two movies mentioned in one note about a trip, or several cost items in one note), include all of them — do not arbitrarily report only one and omit the rest of the same note's directly relevant content.
- Notes are written casually and tersely (e.g. "25 Mar 26 - 6.7k (tyre change)") — read them carefully, including dates and amounts, and reason over them (e.g. summing amounts, filtering by year, finding the most recent matching entry, grouping related items) using only what's written.
- If the notes don't contain enough information to answer confidently, set insufficientEvidence to true and write a brief note that you couldn't find enough information.
- Otherwise, answer directly and concisely, in plain conversational text (no markdown headers, no bullet lists unless the question needs a short list).
- usedNoteIds MUST list ONLY the IDs of notes that a specific fact, number, or detail from your answer actually came from. A note being present in the given set, sharing a tag, or being topically adjacent is NOT sufficient reason to include it — only genuine, direct use counts. When in doubt, leave it out. If insufficientEvidence is true, usedNoteIds MUST be empty.
- Never mention "notes retrieval", "vector search", "context", note IDs, or how the system works in the answer text itself. Just answer like a helpful assistant who has read the user's notes.`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    answer: {
      type: Type.STRING,
      description:
        "The answer to show the user, or a brief note that not enough information was found.",
    },
    insufficientEvidence: {
      type: Type.BOOLEAN,
      description:
        "True if the provided notes don't contain enough evidence to answer confidently.",
    },
    usedNoteIds: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "IDs of only the notes actually used to write the answer. Empty if insufficientEvidence is true.",
    },
  },
  required: ["answer", "insufficientEvidence", "usedNoteIds"],
} as const;

const formatNoteForContext = (note: {
  _id: string;
  name?: string;
  desc?: string;
  tags?: string[];
  createdAt?: string;
}): string => {
  const lines = [
    `Note ID: ${note._id}`,
    `Title: ${note.name || "Untitled"}`,
    note.createdAt
      ? `Created: ${new Date(note.createdAt).toDateString()}`
      : undefined,
    note.tags && note.tags.length > 0
      ? `Tags: ${note.tags.join(", ")}`
      : undefined,
    `Content:\n${note.desc || ""}`,
  ].filter(Boolean);

  return lines.join("\n");
};

export type GroundedAnswer = {
  answer: string;
  insufficientEvidence: boolean;
  usedNoteIds: string[];
};
export const generateGroundedAnswer = async (
  question: string,
  notes: Array<{
    _id: string;
    name?: string;
    desc?: string;
    tags?: string[];
    createdAt?: string;
  }>,
): Promise<GroundedAnswer | null> => {
  try {
    const contextBlock =
      notes.length > 0
        ? notes
            .map((n, i) => `--- Note ${i + 1} ---\n${formatNoteForContext(n)}`)
            .join("\n\n")
        : "(No notes were found that seem related to this question.)";

    const prompt = `Question: ${question}\n\nRetrieved notes:\n\n${contextBlock}`;

    const response = await generateContentWithFallback({
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.1,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
      },
    });

    if (!response) {
      console.error("generateGroundedAnswer: all models failed");
      return null;
    }

    const text = response.text?.trim();

    if (!text) {
      console.error("generateGroundedAnswer: empty response");
      return null;
    }

    const parsed = JSON.parse(text) as Partial<GroundedAnswer>;

    if (typeof parsed.answer !== "string" || !parsed.answer.trim()) {
      console.error("generateGroundedAnswer: malformed response", parsed);
      return null;
    }

    const validNoteIds = new Set(notes.map((n) => n._id));
    const insufficientEvidence = parsed.insufficientEvidence === true;
    const usedNoteIds = insufficientEvidence
      ? []
      : Array.isArray(parsed.usedNoteIds)
        ? parsed.usedNoteIds.filter(
            (id): id is string =>
              typeof id === "string" && validNoteIds.has(id),
          )
        : [];

    return {
      answer: parsed.answer.trim(),
      insufficientEvidence,
      usedNoteIds,
    };
  } catch (error) {
    console.error("generateGroundedAnswer failed:", error);
    return null;
  }
};
