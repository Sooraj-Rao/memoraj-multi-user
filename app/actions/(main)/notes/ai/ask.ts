'use server'
import {
  RetrievedNote,
  retrieveNotes,
} from "@/app/lib/(main)/notes/ai/gemini/embeddings/retrieval";
import {
  ConversationTurn,
  resolveFollowUpQuestion,
} from "./../../../../lib/(main)/notes/ai/gemini/generation/followup";
import { filterNotesRelevantToQuestion } from "@/app/lib/(main)/notes/ai/gemini/generation/relevance";
import {
  detectIntent,
  detectYearFilter,
} from "@/app/lib/(main)/notes/ai/gemini/utils/question-intent";
import { extractRecords } from "@/app/lib/(main)/notes/ai/gemini/generation/extraction";
import {
  computeLast,
  computeSum,
} from "@/app/lib/(main)/notes/helpers/calculations";
import { generateGroundedAnswer } from "@/app/lib/(main)/notes/ai/gemini/generation/generation";
import { requireCurrentUserId } from "@/app/lib/shared/auth/current-user";

export type { ConversationTurn };

const CONTEXT_NOTE_LIMIT = 8;

const RELEVANCE_CANDIDATE_POOL = 15;

type SourceNote = {
  _id: string;
  name?: string;
  tags?: string[];
  createdAt?: string;
};

export type AskMyNotesResult = {
  success: boolean;
  answer: string;
  sources: SourceNote[];
  computed: boolean;
};

const buildSources = (
  usedNoteIds: string[],
  notesById: Map<string, RetrievedNote>,
): SourceNote[] =>
  usedNoteIds
    .map((id) => notesById.get(id))
    .filter((note): note is RetrievedNote => Boolean(note))
    .map((note) => ({
      _id: note._id,
      name: note.name,
      tags: note.tags,
      createdAt: note.createdAt,
    }));

export const AskMyNotes = async (
  question: string,
  history: ConversationTurn[] = [],
): Promise<AskMyNotesResult> => {
  const trimmed = question?.trim();

  if (!trimmed) {
    return {
      success: false,
      answer: "Please enter a question.",
      sources: [],
      computed: false,
    };
  }

  try {
    const userId = await requireCurrentUserId();
    const resolvedQuestion = await resolveFollowUpQuestion(trimmed, history);

    // Scoped to the current user only — Ask My Notes must never retrieve or
    // ground its answer in another user's notes.
    const ranked = await retrieveNotes(userId, resolvedQuestion, {
      keywordLimit: 40,
      vectorLimit: 20,
    });

    const scoredCandidates = ranked.filter((note) => note._matchScore > 0);

    const candidatePool = scoredCandidates.slice(0, RELEVANCE_CANDIDATE_POOL);
    const relevantIds = new Set(
      await filterNotesRelevantToQuestion(resolvedQuestion, candidatePool),
    );

    const topNotes = candidatePool
      .filter((note) => relevantIds.has(note._id))
      .slice(0, CONTEXT_NOTE_LIMIT);

    const notesById = new Map(topNotes.map((note) => [note._id, note]));

    const intent = detectIntent(resolvedQuestion);

    if (intent) {
      const yearFilter = detectYearFilter(resolvedQuestion);
      const records = await extractRecords(topNotes);

      const deterministic =
        intent === "sum"
          ? computeSum(records, yearFilter)
          : computeLast(records, yearFilter);

      if (deterministic) {
        return {
          success: true,
          answer: deterministic.answer,
          sources: buildSources(deterministic.usedNoteIds, notesById),
          computed: true,
        };
      }
    }

    const result = await generateGroundedAnswer(resolvedQuestion, topNotes);

    if (result === null) {
      return {
        success: false,
        answer:
          "AI is currently unavailable, so I couldn't answer that. Please try again in a moment.",
        sources: [],
        computed: false,
      };
    }

    return {
      success: true,
      answer: result.answer,
      sources: buildSources(result.usedNoteIds, notesById),
      computed: false,
    };
  } catch (error) {
    console.error("AskMyNotes failed:", error);
    return {
      success: false,
      answer: "Something went wrong answering that. Please try again.",
      sources: [],
      computed: false,
    };
  }
};
