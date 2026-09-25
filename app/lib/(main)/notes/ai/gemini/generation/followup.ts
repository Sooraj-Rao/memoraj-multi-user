import { generateContentWithFallback } from "./call-gemini";

export type ConversationTurn = {
  question: string;
  answer: string;
};

export const MAX_HISTORY_TURNS = 3;

const REWRITE_SYSTEM_INSTRUCTION = `You decide whether a NEW message in a conversation is a genuine follow-up to what was just discussed, or an independent new question — then respond accordingly.

You will be given the recent conversation (previous questions and answers) and a NEW message.

DEFAULT BEHAVIOR: assume the new message is a fresh, standalone question and return it EXACTLY AS WRITTEN. Do not merge in the previous topic, subject, or details unless the new message is clearly, grammatically incomplete without them.

Only rewrite when the new message genuinely cannot be understood on its own — e.g. it uses a pronoun or reference with no subject ("was that expensive?", "when was it last done?"), omits a subject entirely ("only in 2026?", "what about last year?"), or is a short continuation that only makes sense attached to the exact same subject just discussed ("and the tyre?"). In those cases, and ONLY those cases, fill in the missing subject/topic/filter from the conversation — nothing more.

CRITICAL: a new message that introduces a different subject or topic than the previous turn is NOT a follow-up, no matter how short it is or how soon after the previous question it comes. Treat it as fully independent and return it completely unchanged. Do not force a connection to the previous topic that the message doesn't make itself — an unnecessary rewrite that drags an unrelated question back into the wrong topic is a serious error.

Examples:
- Previous topic: bike spending. New message: "only in 2026?" -> incomplete alone (no subject) -> rewrite to "How much have I spent on my bike in 2026?"
- Previous topic: a saved website link. New message: "whats my expenses" -> already complete and about a different subject -> return UNCHANGED: "whats my expenses"
- Previous topic: a note about movies. New message: "what are movies i watched till date" -> already a complete question -> return UNCHANGED, even though it's topically similar to the previous turn.
- Previous topic: food expenses just answered. New message: "wasnt popcorn was food?" -> directly challenges the specific claim just made, meaningless without it -> keep tied to that context.

When genuinely unsure, prefer returning the message UNCHANGED — a missed rewrite just means the user re-asks with more detail; an incorrect rewrite silently gives them a wrong or nonsensical answer.

Respond with ONLY the resulting text — the rewritten question if truly needed, or the original message verbatim otherwise. No quotes, no explanation, no preamble.`;

export const resolveFollowUpQuestion = async (
  question: string,
  history: ConversationTurn[],
): Promise<string> => {
  if (history.length === 0) return question;

  try {
    const recentHistory = history.slice(-MAX_HISTORY_TURNS);
    const historyBlock = recentHistory
      .map(
        (turn, i) => `Q${i + 1}: ${turn.question}\nA${i + 1}: ${turn.answer}`,
      )
      .join("\n\n");

    const prompt = `Conversation so far:\n${historyBlock}\n\nNew follow-up message: "${question}"`;

    const response = await generateContentWithFallback({
      contents: prompt,
      config: {
        systemInstruction: REWRITE_SYSTEM_INSTRUCTION,
        temperature: 0,
      },
    });

    const rewritten = response?.text?.trim();
    return rewritten || question;
  } catch (error) {
    console.error("resolveFollowUpQuestion failed:", error);
    return question;
  }
};
