"use server";

import { RetrievedNote, retrieveNotes } from "@/app/lib/(main)/notes/ai/gemini/embeddings/retrieval";
import { requireCurrentUserId } from "@/app/lib/shared/auth/current-user";

export const HybridSearchInfo = async (query: string) => {
  try {
    const userId = await requireCurrentUserId();
    const data = await retrieveNotes(userId, query);
    return { success: true, data };
  } catch (error) {
    console.error("HybridSearchInfo failed:", error);
    return { success: false, data: [] as RetrievedNote[] };
  }
};
