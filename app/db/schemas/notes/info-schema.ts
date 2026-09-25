import mongoose, { Schema } from "mongoose";

const infoSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
    },
    favorite: {
      type: Number,
      default: null,
    },
    desc: {
      type: String,
    },
    tags: [
      {
        type: String,
        trim: true,
        lowercase: true,
      },
    ],
    category: {
      type: String,
      trim: true,
      default: "Notes",
    },
    reminderAt: {
      type: Date,
      default: null,
    },
    reminderSent: {
      type: Boolean,
      default: false,
    },
    reminderEmailSent: {
      type: Boolean,
      default: false,
    },
    attachments: {
      type: [
        {
          _id: false,
          fileId: { type: String, required: true },
          fileName: { type: String, required: true },
          mimeType: { type: String },
          size: { type: Number },
          webViewLink: { type: String },
        },
      ],
      default: [],
    },
    embedding: {
      type: [Number],
      select: false,
      default: undefined,
    },
    embeddingUpdatedAt: {
      type: Date,
      select: false,
      default: undefined,
    },
    embeddingError: {
      type: Boolean,
      select: false,
      default: undefined,
    },
  },
  {
    timestamps: true,
  },
);

infoSchema.index({ userId: 1, favorite: 1 });
infoSchema.index({ userId: 1, reminderAt: 1, reminderSent: 1 });

export default mongoose.models.Info || mongoose.model("Info", infoSchema);
