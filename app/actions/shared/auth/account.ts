"use server";

import { connectDB } from "@/app/db/mongo";
import User from "@/app/db/schemas/auth/user-schema";
import { requireCurrentUserId } from "@/app/lib/shared/auth/current-user";

export const GetMyAccount = async (): Promise<{
  success: boolean;
  email?: string;
  telegramChatId?: string | null;
}> => {
  try {
    const userId = await requireCurrentUserId();
    await connectDB();

    const user = await User.findById(userId)
      .select("email telegramChatId")
      .lean();

    if (!user) {
      return { success: false };
    }

    return {
      success: true,
      email: user.email,
      telegramChatId: user.telegramChatId ?? null,
    };
  } catch (error) {
    console.error("GetMyAccount failed:", error);
    return { success: false };
  }
};

// Lets the signed-in user set (or clear) their own Telegram destination.
// The chat id always belongs to whoever is authenticated server-side — a
// user can never set another user's Telegram destination, because there is
// no userId parameter here for the client to tamper with.
export const UpdateMyTelegramChatId = async (
  chatId: string,
): Promise<{ success: boolean; message: string }> => {
  try {
    const userId = await requireCurrentUserId();
    await connectDB();

    const trimmed = chatId?.trim() || null;

    await User.findByIdAndUpdate(userId, { telegramChatId: trimmed });

    return {
      success: true,
      message: trimmed
        ? "Telegram notifications connected."
        : "Telegram notifications disconnected.",
    };
  } catch (error) {
    console.error("UpdateMyTelegramChatId failed:", error);
    return { success: false, message: "Failed to update Telegram settings." };
  }
};
