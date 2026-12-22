"use server"

import mongoose from "mongoose"
import connectDB from "@/src/lib/db"
import { Job } from "@/src/models/job.model"
import { Application } from "@/src/models/application.model"
import { Interview } from "@/src/models/interview.model"
import { ResumeChunk } from "@/src/models/resume-chunk.model"
import { User } from "@/src/models/users.model"
import { connection } from "next/server"
import { revalidatePath } from "next/cache"
import {
  createJobSchema,
  updateJobSchema,
  CreateJobInput,
  UpdateJobInput,
  escapeRegex,
} from "@/src/lib/validations"
import { createNotification } from "@/src/actions/notification.actions"
import { verifySession } from "@/src/lib/auth-server"
import { sendEmail, buildBrandedEmailHtml } from "@/src/lib/mailer"

export async function getMyJobsAction() {
  await connection()
  try {
    const session = await verifySession(["hr", "admin"])
    if (!session.success) {
      return { success: false, code: session.error }
    }

    await connectDB()
    const jobs = await Job.find({ postedBy: session.user._id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()

    return {
      success: true,
      jobs: JSON.parse(JSON.stringify(jobs)),
    }
  } catch {
    return { success: false, code: "SERVER_ERROR" }
  }
}

export async function deleteJobAction(jobId: string) {
  await connection()
  try {
    const session = await verifySession(["hr", "admin"])
    if (!session.success) {
      return { success: false, code: session.error }
    }

    await connectDB()
    const deleteFilter =
      session.user.role === "admin"
        ? { _id: jobId }
        : { _id: jobId, postedBy: session.user._id }
    const deletedJob = await Job.findOneAndDelete(deleteFilter)

    if (!deletedJob) {
      return { success: false, code: "NOT_FOUND" }
    }

    // Cascade delete associated applications, interviews, and vector resume chunks
    await Promise.all([
      Application.deleteMany({ job: jobId }),
      Interview.deleteMany({ job: jobId }),
      ResumeChunk.deleteMany({ jobId }),
    ])

    revalidatePath("/admin/jobs")
    revalidatePath("/admin/dashboard")
    revalidatePath("/hr/jobs")
    revalidatePath("/hr/dashboard")
    revalidatePath("/hr/applications")
    revalidatePath("/candidate/jobs")
    revalidatePath("/candidate/applications")
    revalidatePath("/jobs")
    revalidatePath("/")
    return { success: true }
  } catch {
    return { success: false, code: "SERVER_ERROR" }
  }
}

export async function createJobAction(jobData: CreateJobInput) {
  await connection()
  try {
    const session = await verifySession(["hr", "admin"])
    if (!session.success) {
      return { success: false, code: session.error, message: session.message }
    }

    const result = createJobSchema.safeParse(jobData)
    if (!result.success) {
      return {
        success: false,
        code: "VALIDATION_ERROR",
        message: result.error.issues[0].message,
      }
    }

    await connectDB()

    const resolvedStatus =
      session.user.role === "admin"
        ? result.data.status || "active"
        : result.data.status === "draft"
          ? "draft"
          : "pending"

    const newJob = await Job.create({
      ...result.data,
      postedBy: session.user._id,
      status: resolvedStatus,
      rejectionReason: "",
    })

    if (session.user.role === "hr" && resolvedStatus === "pending") {
      const admins = await User.find({ role: "admin" }).select("_id").lean()
      await Promise.all(
        admins.map((admin) =>
          createNotification({
            recipient: admin._id.toString(),
            sender: session.user._id,
            message: `New Job Pending Approval: "${newJob.title}" by ${session.user.name}`,
            link: "/admin/jobs",
            type: "info",
          })
        )
      )
    }

    revalidatePath("/admin/jobs")
    revalidatePath("/admin/dashboard")
    revalidatePath("/hr/jobs")
    revalidatePath("/hr/dashboard")
    revalidatePath("/candidate/jobs")
    revalidatePath("/jobs")
    revalidatePath("/")

    return {
      success: true,
      job: JSON.parse(JSON.stringify(newJob)),
      message:
        resolvedStatus === "pending"
          ? "Job submitted and pending Admin approval!"
          : "Job created successfully!",
    }
  } catch {
    return { success: false, code: "SERVER_ERROR" }
  }
}

export async function updateJobAction(jobId: string, updates: UpdateJobInput) {
  await connection()
  try {
    const session = await verifySession(["hr", "admin"])
    if (!session.success) {
      return { success: false, code: session.error, message: session.message }
    }

    const result = updateJobSchema.safeParse(updates)
    if (!result.success) {
      return {
        success: false,
        code: "VALIDATION_ERROR",
        message: result.error.issues[0].message,
      }
    }

    if (
      result.data.salary &&
      result.data.salary.max < result.data.salary.min
    ) {
      return {
        success: false,
        code: "VALIDATION_ERROR",
        message: "Maximum salary must be greater than or equal to minimum salary!",
      }
    }

    await connectDB()
    const filter =
      session.user.role === "admin"
        ? { _id: jobId }
        : { _id: jobId, postedBy: session.user._id }

    const existingJob = await Job.findOne(filter).lean()
    if (!existingJob) {
      return {
        success: false,
        code: "NOT_FOUND_OR_UNAUTHORIZED",
        message: "Job not found or unauthorized",
      }
    }

    const updatePayload: Record<string, unknown> = { ...result.data }
    let resubmittedForReview = false

    if (session.user.role === "hr") {
      if (existingJob.status === "rejected") {
        if (result.data.status === "draft") {
          updatePayload.status = "draft"
        } else {
          updatePayload.status = "pending"
          updatePayload.rejectionReason = ""
          resubmittedForReview = true
        }
      } else if (existingJob.status === "pending") {
        // HR cannot self-approve a pending job directly to active
        updatePayload.status =
          result.data.status === "draft" ? "draft" : "pending"
      } else if (existingJob.status === "draft") {
        // Publishing a draft requires Admin review
        if (result.data.status && result.data.status !== "draft") {
          updatePayload.status = "pending"
          resubmittedForReview = true
        }
      } else if (
        existingJob.status === "active" ||
        existingJob.status === "closed"
      ) {
        if (result.data.status) {
          const allowed = ["active", "closed", "draft"]
          updatePayload.status = allowed.includes(result.data.status)
            ? result.data.status
            : existingJob.status
        }
      }
    }

    const updatedJob = await Job.findOneAndUpdate(
      filter,
      { $set: updatePayload },
      { new: true }
    ).lean()

    if (!updatedJob) {
      return {
        success: false,
        code: "NOT_FOUND_OR_UNAUTHORIZED",
        message: "Job not found or unauthorized",
      }
    }

    if (resubmittedForReview) {
      const admins = await User.find({ role: "admin" }).select("_id").lean()
      await Promise.all(
        admins.map((admin) =>
          createNotification({
            recipient: admin._id.toString(),
            sender: session.user._id,
            message: `New Job Pending Approval: "${updatedJob.title}" by ${session.user.name}`,
            link: "/admin/jobs",
            type: "info",
          })
        )
      )
    }

    revalidatePath("/admin/jobs")
    revalidatePath("/admin/dashboard")
    revalidatePath("/hr/jobs")
    revalidatePath("/hr/dashboard")
    revalidatePath("/candidate/jobs")
    revalidatePath("/jobs")
    revalidatePath("/")
    return { success: true, job: JSON.parse(JSON.stringify(updatedJob)) }
  } catch {
    return { success: false, code: "SERVER_ERROR" }
  }
}

export async function adminApproveJobAction(jobId: string) {
  await connection()
  try {
    const session = await verifySession(["admin"])
    if (!session.success) {
      return { success: false, code: session.error, message: session.message }
    }

    if (!mongoose.Types.ObjectId.isValid(jobId)) {
      return {
        success: false,
        code: "VALIDATION_ERROR",
        message: "Invalid job ID.",
      }
    }

    await connectDB()
    const job = await Job.findByIdAndUpdate(
      jobId,
      { $set: { status: "active", rejectionReason: "" } },
      { new: true }
    )
      .populate("postedBy", "name email")
      .lean()

    if (!job) {
      return {
        success: false,
        code: "NOT_FOUND",
        message: "Job not found.",
      }
    }

    const postedByDoc = job.postedBy as unknown as {
      _id?: { toString(): string }
      name?: string
      email?: string
      toString?: () => string
    }
    const hrId = postedByDoc?._id
      ? postedByDoc._id.toString()
      : String(job.postedBy)
    const hrName = postedByDoc?.name || "Recruiter"
    const hrEmail = postedByDoc?.email || ""

    await createNotification({
      recipient: hrId,
      sender: session.user._id,
      message: `Your job "${job.title}" has been approved by Admin and is now live!`,
      link: "/hr/jobs",
      type: "success",
    })

    if (hrEmail) {
      const subject = `Job Approved: "${job.title}" is now live`
      const bodyText = `Hello ${hrName},\n\nYour job posting "${job.title}" at ${job.company} has been approved by an Administrator and is now live on TalentaSync.\n\nCandidates can now discover and apply to your job listing.\n\nBest regards,\nTalentaSync Admin Team`
      void sendEmail({
        to: hrEmail,
        subject,
        html: buildBrandedEmailHtml(subject, bodyText),
        text: bodyText,
      }).catch(() => null)
    }

    revalidatePath("/admin/jobs")
    revalidatePath("/admin/dashboard")
    revalidatePath("/hr/jobs")
    revalidatePath("/hr/dashboard")
    revalidatePath("/candidate/jobs")
    revalidatePath("/jobs")
    revalidatePath("/")

    return {
      success: true,
      job: JSON.parse(JSON.stringify(job)),
      message: "Job approved and HR notified!",
    }
  } catch {
    return {
      success: false,
      code: "SERVER_ERROR",
      message: "Failed to approve job.",
    }
  }
}

export async function adminRejectJobAction(jobId: string, reason: string) {
  await connection()
  try {
    const session = await verifySession(["admin"])
    if (!session.success) {
      return { success: false, code: session.error, message: session.message }
    }

    if (!mongoose.Types.ObjectId.isValid(jobId)) {
      return {
        success: false,
        code: "VALIDATION_ERROR",
        message: "Invalid job ID.",
      }
    }

    const cleanReason = (reason || "").trim()
    if (cleanReason.length < 3) {
      return {
        success: false,
        code: "VALIDATION_ERROR",
        message: "Please provide a rejection reason (at least 3 characters).",
      }
    }

    await connectDB()
    const job = await Job.findByIdAndUpdate(
      jobId,
      { $set: { status: "rejected", rejectionReason: cleanReason } },
      { new: true }
    )
      .populate("postedBy", "name email")
      .lean()

    if (!job) {
      return {
        success: false,
        code: "NOT_FOUND",
        message: "Job not found.",
      }
    }

    const postedByDoc = job.postedBy as unknown as {
      _id?: { toString(): string }
      name?: string
      email?: string
    }
    const hrId = postedByDoc?._id
      ? postedByDoc._id.toString()
      : String(job.postedBy)
    const hrName = postedByDoc?.name || "Recruiter"
    const hrEmail = postedByDoc?.email || ""

    await createNotification({
      recipient: hrId,
      sender: session.user._id,
      message: `Your job "${job.title}" was rejected by Admin. Reason: ${cleanReason}`,
      link: "/hr/jobs",
      type: "alert",
    })

    if (hrEmail) {
      const subject = `Job Posting Update: "${job.title}" requires changes`
      const bodyText = `Hello ${hrName},\n\nYour job posting "${job.title}" at ${job.company} was not approved by the Administrator.\n\nReason: ${cleanReason}\n\nYou can edit and resubmit this job from your HR Jobs dashboard for re-review.\n\nBest regards,\nTalentaSync Admin Team`
      void sendEmail({
        to: hrEmail,
        subject,
        html: buildBrandedEmailHtml(subject, bodyText),
        text: bodyText,
      }).catch(() => null)
    }

    revalidatePath("/admin/jobs")
    revalidatePath("/admin/dashboard")
    revalidatePath("/hr/jobs")
    revalidatePath("/hr/dashboard")
    revalidatePath("/candidate/jobs")
    revalidatePath("/jobs")
    revalidatePath("/")

    return {
      success: true,
      job: JSON.parse(JSON.stringify(job)),
      message: "Job rejected and HR notified.",
    }
  } catch {
    return {
      success: false,
      code: "SERVER_ERROR",
      message: "Failed to reject job.",
    }
  }
}

export async function getAllActiveJobsAction(
  searchQuery: string = "",
  jobTypeFilter: string = "all",
  extraFilters?: {
    location?: string
    experienceLevel?: string
    minSalary?: number
  }
) {
  await connection()
  try {
    await connectDB()

    const filter: Record<string, unknown> = { status: "active" }
    if (jobTypeFilter && jobTypeFilter !== "all") {
      filter.jobType = jobTypeFilter.toLowerCase()
    }

    if (extraFilters?.location && extraFilters.location.trim().length > 0) {
      filter.location = {
        $regex: escapeRegex(extraFilters.location.trim()),
        $options: "i",
      }
    }

    if (
      extraFilters?.experienceLevel &&
      extraFilters.experienceLevel.trim().length > 0 &&
      extraFilters.experienceLevel.toLowerCase() !== "all"
    ) {
      filter.experienceLevel = extraFilters.experienceLevel.toLowerCase()
    }

    if (
      typeof extraFilters?.minSalary === "number" &&
      !Number.isNaN(extraFilters.minSalary) &&
      extraFilters.minSalary > 0
    ) {
      filter["salary.max"] = { $gte: extraFilters.minSalary }
    }

    const trimmed = searchQuery.trim()
    if (trimmed) {
      const safeRegex = escapeRegex(trimmed)
      filter.$or = [
        { title: { $regex: safeRegex, $options: "i" } },
        { company: { $regex: safeRegex, $options: "i" } },
        { location: { $regex: safeRegex, $options: "i" } },
        { skills: { $regex: safeRegex, $options: "i" } },
      ]
    }

    const jobs = await Job.find(filter)
      .populate("postedBy", "name email")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()

    return {
      success: true,
      jobs: JSON.parse(JSON.stringify(jobs)),
    }
  } catch {
    return { success: false, code: "SERVER_ERROR", jobs: [] }
  }
}

export async function getAllPlatformJobsAction() {
  await connection()
  try {
    const session = await verifySession(["admin"])
    if (!session.success) {
      return { success: false, code: session.error }
    }

    await connectDB()
    const jobs = await Job.find({})
      .populate("postedBy", "name email avatar")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean()

    return {
      success: true,
      jobs: JSON.parse(JSON.stringify(jobs)),
    }
  } catch {
    return { success: false, code: "SERVER_ERROR" }
  }
}

export async function adminDeleteJobAction(jobId: string, reason: string) {
  await connection()
  try {
    const session = await verifySession(["admin"])
    if (!session.success) {
      return { success: false, message: "Forbidden" }
    }

    await connectDB()
    const job = await Job.findById(jobId)
    if (!job) {
      return { success: false, message: "Job not found" }
    }

    const hrId = job.postedBy.toString()
    const jobTitle = job.title

    await Promise.all([
      Job.findByIdAndDelete(jobId),
      Application.deleteMany({ job: jobId }),
      Interview.deleteMany({ job: jobId }),
      ResumeChunk.deleteMany({ jobId }),
    ])

    await createNotification({
      recipient: hrId,
      sender: session.user._id,
      message: `Your job "${jobTitle}" was removed by Admin. Reason: ${reason}`,
      link: "/hr/jobs",
      type: "alert",
    })

    revalidatePath("/admin/jobs")
    revalidatePath("/admin/dashboard")
    revalidatePath("/hr/jobs")
    revalidatePath("/hr/dashboard")
    revalidatePath("/candidate/jobs")
    revalidatePath("/jobs")
    revalidatePath("/")

    return { success: true, message: "Job deleted and HR notified!" }
  } catch {
    return { success: false, message: "Server Error" }
  }
}

export async function getPublicJobsAction() {
  try {
    await connectDB()
    const jobs = await Job.find({ status: "active" })
      .sort({ createdAt: -1 })
      .limit(3)
      .lean()

    return {
      success: true,
      jobs: JSON.parse(JSON.stringify(jobs)),
    }
  } catch {
    return { success: false, jobs: [] }
  }
}
