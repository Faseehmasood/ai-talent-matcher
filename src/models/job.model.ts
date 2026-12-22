import mongoose, { Schema, Document } from "mongoose"

export interface IJob extends Document {
  title: string
  description: string
  company: string
  location: string
  salary: {
    min: number
    max: number
    currency: string
  }
  skills: string[]
  jobType: "full-time" | "part-time" | "contract" | "remote" | "hybrid"
  experienceLevel: "entry" | "mid" | "senior" | "lead"
  status: "pending" | "active" | "rejected" | "closed" | "draft"
  rejectionReason?: string
  postedBy: mongoose.Types.ObjectId
  createdAt: Date
  updatedAt: Date
}

const jobSchema = new Schema<IJob>(
  {
    title: {
      type: String,
      required: [true, "Job title is required"],
      trim: true,
      maxlength: [100, "Title cannot exceed 100 characters"],
    },
    description: {
      type: String,
      required: [true, "Job description is required"],
      trim: true,
    },
    company: {
      type: String,
      required: [true, "Company name is required"],
      trim: true,
    },
    location: {
      type: String,
      required: [true, "Location is required"],
      trim: true,
    },
    salary: {
      min: {
        type: Number,
        required: [true, "Minimum salary is required"],
      },
      max: {
        type: Number,
        required: [true, "Maximum salary is required"],
      },
      currency: {
        type: String,
        default: "USD",
      },
    },
    skills: {
      type: [String],
      required: [true, "Skills are required"],
    },
    jobType: {
      type: String,
      enum: ["full-time", "part-time", "contract", "remote", "hybrid"],
      required: [true, "Job type is required"],
    },
    experienceLevel: {
      type: String,
      enum: ["entry", "mid", "senior", "lead"],
      default: "mid",
    },
    status: {
      type: String,
      enum: ["pending", "active", "rejected", "closed", "draft"],
      default: "pending",
    },
    rejectionReason: {
      type: String,
      default: "",
    },
    postedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Posted by is required"],
    },
  },
  {
    timestamps: true,
  }
)

jobSchema.index({ status: 1, createdAt: -1 })
jobSchema.index({ postedBy: 1, createdAt: -1 })
jobSchema.index({ title: "text", description: "text", skills: "text" })

export const Job =
  mongoose.models.Job || mongoose.model<IJob>("Job", jobSchema)
