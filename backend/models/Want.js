import mongoose from "mongoose";
const { Schema } = mongoose;

/** A founder tapping "I want this" on a startup that hasn't offered seats yet. One per pair. */
const WantSchema = new Schema(
  {
    startupId: { type: Schema.Types.ObjectId, ref: "Startup", required: true, index: true }, // the startup that's wanted
    by: { type: Schema.Types.ObjectId, ref: "Startup", required: true }, // the founder's startup that wants it
  },
  { timestamps: true }
);

WantSchema.index({ startupId: 1, by: 1 }, { unique: true });

export default mongoose.models.Want || mongoose.model("Want", WantSchema);
