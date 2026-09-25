import mongoose, { Schema } from "mongoose";

const todoReminderSchema = new Schema(
  {
    at: { type: Date, default: null },
    sent: { type: Boolean, default: false },
    emailSent: { type: Boolean, default: false },
  },
  { _id: false },
);


const todoRepeatSchema = new Schema(
  {
    frequency: {
      type: String,
      enum: ["daily", "weekly", "monthly", "yearly"],
      default: null,
    },
    interval: { type: Number, default: 1 },
    dailyTimes: { type: [String], default: [] },
    time: { type: String, default: "09:00" },
    weekdays: { type: [Number], default: [] },
    dayOfMonth: { type: Number, default: null },
    month: { type: Number, default: null },
    monthDay: { type: Number, default: null },
    endDate: { type: Date, default: null },
    startDate: { type: String, default: null },
    timeZone: { type: String, default: null },
    nextAt: { type: Date, default: null },
  },
  { _id: false },
);

const todoSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    category: {
      type: String,
      trim: true,
      default: null,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    reminder: {
      type: todoReminderSchema,
      default: null,
    },
    repeat: {
      type: todoRepeatSchema,
      default: null,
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
    completed: {
      type: Boolean,
      default: false,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

todoSchema.index({ userId: 1, "reminder.at": 1, "reminder.sent": 1 });
todoSchema.index({ userId: 1, "repeat.nextAt": 1 });
todoSchema.index({ userId: 1, completed: 1, completedAt: 1 });

export default mongoose.models.Todo || mongoose.model("Todo", todoSchema);
