import {
  ApiError,
  GenerateContentConfig,
  GenerateContentResponse,
} from "@google/genai";
import { GEMINI_MODEL_CHAIN, GeminiModel } from "../utils/gemini-models";
import { isLikelyExhausted, recordUsage } from "../utils/model-usage";
import { getGenAIClient } from "../embeddings/embeddings";

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404]);

const isNonRetryable = (error: unknown): boolean =>
  error instanceof ApiError && NON_RETRYABLE_STATUSES.has(error.status);

export const generateContentWithFallback = async (params: {
  contents: string;
  config?: GenerateContentConfig;
}): Promise<GenerateContentResponse | null> => {
  const genAI = getGenAIClient();

  const candidateModels: GeminiModel[] = [];
  for (const model of GEMINI_MODEL_CHAIN) {
    if (!(await isLikelyExhausted(model))) {
      candidateModels.push(model);
    }
  }

  const modelsToTry =
    candidateModels.length > 0 ? candidateModels : [...GEMINI_MODEL_CHAIN];

  let lastError: unknown = null;

  for (const model of modelsToTry) {
    try {
      const response = await genAI.models.generateContent({
        model,
        contents: params.contents,
        config: params.config,
      });

      await recordUsage(model);
      return response;
    } catch (error) {
      lastError = error;
      await recordUsage(model);

      if (isNonRetryable(error)) {
        console.error(`Gemini call failed on ${model} (non-retryable):`, error);
        break;
      }

      console.error(
        `Gemini call failed on ${model}, trying next model:`,
        error,
      );
    }
  }

  console.error(
    "generateContentWithFallback: all models exhausted/failed.",
    lastError,
  );
  return null;
};
