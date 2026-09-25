import { GoogleGenAI } from "@google/genai";
export const EMBEDDING_MODEL = "gemini-embedding-2";
export const EMBEDDING_DIMENSIONS = 3072;

let client: GoogleGenAI | null = null;

export const getGenAIClient = () => {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not defined");
  }

  if (!client) {
    client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }

  return client;
};

export const buildEmbeddingSource = ({
  name,
  desc,
  tags,
}: {
  name?: string;
  desc?: string;
  tags?: string[];
}): string => {
  const parts = [
    name?.trim(),
    desc?.trim(),
    tags && tags.length > 0 ? `Tags: ${tags.join(", ")}` : undefined,
  ].filter(Boolean);

  return parts.join("\n\n");
};

export const embedText = async (text: string): Promise<number[] | null> => {
  const trimmed = text?.trim();

  if (!trimmed) {
    return null;
  }

  try {
    const genAI = getGenAIClient();

    const response = await genAI.models.embedContent({
      model: EMBEDDING_MODEL,
      contents: trimmed,
    });

    const values = response.embeddings?.[0]?.values;

    if (!values || values.length === 0) {
      console.error("embedText: empty embedding returned");
      return null;
    }

    return values;
  } catch (error) {
    console.error("embedText failed:", error);
    return null;
  }
};
