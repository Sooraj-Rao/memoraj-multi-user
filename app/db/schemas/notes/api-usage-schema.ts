import mongoose, { Schema } from "mongoose";

const apiUsageSchema = new Schema({
  model: {
    type: String,
    required: true,
  },
  date: {
    type: String,
    required: true,
  },
  count: {
    type: Number,
    default: 0,
  },
});

apiUsageSchema.index({ model: 1, date: 1 }, { unique: true });

export default mongoose.models.ApiUsage || mongoose.model("ApiUsage", apiUsageSchema);
