import mongoose from "mongoose";
import { connectDB } from "@/app/db/mongo";
import { embedText } from "./embeddings";
import Info from "@/app/db/schemas/notes/info-schema";

export const VECTOR_INDEX_NAME =
  process.env.MONGODB_VECTOR_INDEX || "vector_index";

const VECTOR_NUM_CANDIDATES = 150;
const DEFAULT_VECTOR_LIMIT = 20;
const DEFAULT_KEYWORD_LIMIT = 40;

const KEYWORD_WEIGHT = 0.6;
const VECTOR_WEIGHT = 0.4;

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export type RetrievedNote = {
  _id: string;
  name?: string;
  desc?: string;
  tags?: string[];
  favorite?: boolean;
  createdAt?: string;
  updatedAt?: string;
  _matchScore: number;
};

type ScoredCandidate = {
  doc: Omit<RetrievedNote, "_matchScore">;
  keywordScore: number;
  vectorScore: number;
};

const keywordScoreFor = (
  doc: { name?: string; desc?: string; tags?: string[] },
  query: string,
): number => {
  const q = query.toLowerCase();
  const nameMatch = doc.name?.toLowerCase().includes(q);
  const descMatch = doc.desc?.toLowerCase().includes(q);
  const tagMatch = doc.tags?.some((tag) => tag.toLowerCase().includes(q));

  if (nameMatch) return 1;
  if (tagMatch) return 0.85;
  if (descMatch) return 0.7;
  return 0;
};

const toPlainNote = (doc: Record<string, unknown>) =>
  JSON.parse(JSON.stringify(doc)) as Omit<RetrievedNote, "_matchScore">;

// IMPORTANT: every retrieval path here — keyword search AND vector search —
// is scoped to a single userId. This is the boundary that keeps "Ask My
// Notes" and search from ever surfacing another user's notes just because
// they are semantically or lexically similar to the query.
//
// Note for the Atlas Vector Search index: the index used for `$vectorSearch`
// (VECTOR_INDEX_NAME) must define `userId` as a filter field, not only
// `embedding` as the vector field, or the `filter` clause below will be
// rejected. Update the index definition in Atlas accordingly, e.g.:
// { "fields": [
//     { "type": "vector", "path": "embedding", "numDimensions": <dims>, "similarity": "cosine" },
//     { "type": "filter", "path": "userId" }
// ] }
export const retrieveNotes = async (
  userId: string,
  query: string,
  opts?: { keywordLimit?: number; vectorLimit?: number },
): Promise<RetrievedNote[]> => {
  const trimmed = query?.trim();
  if (!trimmed || !userId) return [];

  const keywordLimit = opts?.keywordLimit ?? DEFAULT_KEYWORD_LIMIT;
  const vectorLimit = opts?.vectorLimit ?? DEFAULT_VECTOR_LIMIT;

  await connectDB();

  const candidates = new Map<string, ScoredCandidate>();

  try {
    const regex = new RegExp(escapeRegex(trimmed), "i");
    const keywordResults = await Info.find({
      userId,
      $or: [{ name: regex }, { desc: regex }, { tags: regex }],
    })
      .limit(keywordLimit)
      .select("name desc tags favorite createdAt updatedAt")
      .lean();

    for (const raw of keywordResults) {
      const doc = toPlainNote(raw);
      candidates.set(doc._id, {
        doc,
        keywordScore: keywordScoreFor(doc, trimmed),
        vectorScore: 0,
      });
    }
  } catch (error) {
    console.error("Keyword search failed:", error);
  }

  try {
    const queryEmbedding = await embedText(trimmed);

    if (queryEmbedding) {
      const vectorResults = await Info.aggregate([
        {
          $vectorSearch: {
            index: VECTOR_INDEX_NAME,
            path: "embedding",
            queryVector: queryEmbedding,
            numCandidates: VECTOR_NUM_CANDIDATES,
            limit: vectorLimit,
            // $vectorSearch runs against raw BSON, so the ObjectId stored on
            // each Info document must be matched with an actual ObjectId,
            // not its string form.
            filter: { userId: { $eq: new mongoose.Types.ObjectId(userId) } },
          },
        },
        {
          $project: {
            name: 1,
            desc: 1,
            tags: 1,
            favorite: 1,
            createdAt: 1,
            updatedAt: 1,
            score: { $meta: "vectorSearchScore" },
          },
        },
      ]);

      for (const raw of vectorResults) {
        const { score, ...rest } = raw;
        const doc = toPlainNote(rest);
        const existing = candidates.get(doc._id);

        if (existing) {
          existing.vectorScore = score ?? 0;
        } else {
          candidates.set(doc._id, {
            doc,
            keywordScore: 0,
            vectorScore: score ?? 0,
          });
        }
      }
    }
  } catch (error) {
    console.error("Vector search failed:", error);
  }

  return Array.from(candidates.values())
    .map((c) => ({
      ...c.doc,
      _matchScore:
        c.keywordScore * KEYWORD_WEIGHT + c.vectorScore * VECTOR_WEIGHT,
    }))
    .sort((a, b) => b._matchScore - a._matchScore);
};
