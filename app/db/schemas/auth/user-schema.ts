import mongoose, { Schema } from "mongoose";

const userSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    // Per-user Telegram notification destination. The bot token itself stays
    // a server-only environment secret (TELEGRAM_BOT_TOKEN) and is never
    // stored per-user — only the destination chat id is.
    telegramChatId: {
      type: String,
      default: null,
    },
  },
  { timestamps: true },
);

export default mongoose.models.User || mongoose.model("User", userSchema);
