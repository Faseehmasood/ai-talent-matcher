import mongoose, { Schema, Document } from "mongoose"

export interface ITemplate extends Document {
  hrId: mongoose.Types.ObjectId
  templateType: "OfferLetter" | "Email"
  templateName: string
  subject: string
  body: string
  createdAt: Date
  updatedAt: Date
}

const templateSchema = new Schema<ITemplate>(
  {
    hrId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "HR user reference is required"],
    },
    templateType: {
      type: String,
      enum: ["OfferLetter", "Email"],
      required: [true, "Template type is required"],
    },
    templateName: {
      type: String,
      required: [true, "Template name is required"],
      trim: true,
      maxlength: [100, "Template name cannot exceed 100 characters"],
    },
    subject: {
      type: String,
      required: [true, "Subject is required"],
      trim: true,
      maxlength: [150, "Subject cannot exceed 150 characters"],
    },
    body: {
      type: String,
      required: [true, "Template body is required"],
      trim: true,
      maxlength: [5000, "Body cannot exceed 5000 characters"],
    },
  },
  {
    timestamps: true,
  }
)

templateSchema.index({ hrId: 1, templateType: 1, createdAt: -1 })

export const Template =
  mongoose.models.Template ||
  mongoose.model<ITemplate>("Template", templateSchema)
