import mongoose from "mongoose";
const { Schema } = mongoose;

const TinyApiKeySchema = new Schema(
  {
    key: { type: String },
    api_key: { type: String },
    tiny_api_key: { type: String },
    label: { type: String, default: "default" },
  },
  { timestamps: true }
);

export default mongoose.models.TinyApiKey ||
  mongoose.model("TinyApiKey", TinyApiKeySchema, "tinyfish_apis");
