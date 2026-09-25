export const GEMINI_MODEL_CHAIN = [
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.6-flash",
  "gemini-3.7-flash",
  "gemini-3.8-flash",
] as const;

export type GeminiModel = (typeof GEMINI_MODEL_CHAIN)[number];

export const DAILY_REQUEST_BUDGET: Record<GeminiModel, number> = {
  "gemini-3.1-flash-lite": 1000,
  "gemini-3.5-flash-lite": 1000,
  "gemini-3.5-flash": 250,
  "gemini-3.6-flash": 250,
  "gemini-3.7-flash": 250,
  "gemini-3.8-flash": 250,
};
