import mongoose, { Schema } from "mongoose";


const categorySchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { timestamps: true },
);

// Category names only need to be unique within a single user's account, not
// globally — two different users can both have a "Work" category.
categorySchema.index({ userId: 1, name: 1 }, { unique: true });

export default mongoose.models.Category || mongoose.model("Category", categorySchema);
