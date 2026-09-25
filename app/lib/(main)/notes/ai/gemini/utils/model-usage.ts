import  ApiUsage  from '@/app/db/schemas/notes/api-usage-schema';
import { connectDB } from "@/app/db/mongo";
import { DAILY_REQUEST_BUDGET, GeminiModel } from "./gemini-models";

const todayUTC = (): string => new Date().toISOString().slice(0, 10);

export const isLikelyExhausted = async (
  model: GeminiModel,
): Promise<boolean> => {
  try {
    await connectDB();
    const doc = await ApiUsage.findOne({ model, date: todayUTC() }).lean();
    const count = (doc as { count?: number } | null)?.count ?? 0;
    return count >= DAILY_REQUEST_BUDGET[model];
  } catch (error) {
    console.error("isLikelyExhausted check failed:", error);
    return false;
  }
};

export const recordUsage = async (model: GeminiModel): Promise<void> => {
  try {
    await connectDB();
    await ApiUsage.findOneAndUpdate(
      { model, date: todayUTC() },
      { $inc: { count: 1 } },
      { upsert: true },
    );
  } catch (error) {
    console.error("recordUsage failed:", error);
  }
};
