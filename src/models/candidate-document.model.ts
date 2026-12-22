import mongoose, { Schema, Document } from "mongoose"

export interface ICandidateDocument extends Document {
  candidateId: mongoose.Types.ObjectId
  title: string
  fileName: string
  fileUrl: string
  fileType: "pdf" | "docx"
  fileSize: number
  isPrimary: boolean
  createdAt: Date
  updatedAt: Date
}

const candidateDocumentSchema = new Schema<ICandidateDocument>(
  {
    candidateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Candidate reference is required"],
    },
    title: {
      type: String,
      required: [true, "Document title is required"],
      trim: true,
      maxlength: [120, "Title cannot exceed 120 characters"],
    },
    fileName: {
      type: String,
      required: [true, "File name is required"],
      trim: true,
    },
    fileUrl: {
      type: String,
      required: [true, "File URL is required"],
      trim: true,
    },
    fileType: {
      type: String,
      enum: ["pdf", "docx"],
      required: [true, "File type is required"],
    },
    fileSize: {
      type: Number,
      required: [true, "File size is required"],
      min: 1,
    },
    isPrimary: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
)

candidateDocumentSchema.index({ candidateId: 1, isPrimary: -1, createdAt: -1 })

export const CandidateDocument =
  mongoose.models.CandidateDocument ||
  mongoose.model<ICandidateDocument>(
    "CandidateDocument",
    candidateDocumentSchema
  )
