"use server"

import mongoose from "mongoose"
import { connection } from "next/server"
import { revalidatePath } from "next/cache"
import connectDB from "@/src/lib/db"
import { verifySession } from "@/src/lib/auth-server"
import { Template } from "@/src/models/template.model"
import { User } from "@/src/models/users.model"
import { Application } from "@/src/models/application.model"
import { templateSchema, TemplateInput } from "@/src/lib/validations"
import {
  interpolateTemplate,
  buildBrandedEmailHtml,
  sendEmail,
} from "@/src/lib/mailer"
import { createNotification } from "@/src/actions/notification.actions"

export async function getMyTemplatesAction(
  templateType?: "OfferLetter" | "Email"
) {
  await connection()
  try {
    const session = await verifySession(["hr", "admin"])
    if (!session.success) {
      return { success: false, code: session.error, templates: [] }
    }

    await connectDB()
    const filter: Record<string, unknown> =
      session.user.role === "admin" ? {} : { hrId: session.user._id }

    if (templateType === "OfferLetter" || templateType === "Email") {
      filter.templateType = templateType
    }

    const templates = await Template.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()

    return {
      success: true,
      templates: JSON.parse(JSON.stringify(templates)),
    }
  } catch {
    return { success: false, code: "SERVER_ERROR", templates: [] }
  }
}

export async function createTemplateAction(data: TemplateInput) {
  await connection()
  try {
    const session = await verifySession(["hr", "admin"])
    if (!session.success) {
      return { success: false, code: session.error, message: session.message }
    }

    const parsed = templateSchema.safeParse(data)
    if (!parsed.success) {
      return {
        success: false,
        code: "VALIDATION_ERROR",
        message: parsed.error.issues[0].message,
      }
    }

    await connectDB()
    const created = await Template.create({
      ...parsed.data,
      hrId: session.user._id,
    })

    revalidatePath("/hr/offer-templates")
    revalidatePath("/hr/email-templates")

    return {
      success: true,
      template: JSON.parse(JSON.stringify(created)),
      message: "Template created successfully!",
    }
  } catch {
    return {
      success: false,
      code: "SERVER_ERROR",
      message: "Failed to create template.",
    }
  }
}

export async function updateTemplateAction(
  templateId: string,
  data: Partial<TemplateInput>
) {
  await connection()
  try {
    const session = await verifySession(["hr", "admin"])
    if (!session.success) {
      return { success: false, code: session.error, message: session.message }
    }

    if (!mongoose.Types.ObjectId.isValid(templateId)) {
      return {
        success: false,
        code: "VALIDATION_ERROR",
        message: "Invalid template ID.",
      }
    }

    const parsed = templateSchema.partial().safeParse(data)
    if (!parsed.success) {
      return {
        success: false,
        code: "VALIDATION_ERROR",
        message: parsed.error.issues[0].message,
      }
    }

    await connectDB()
    const filter =
      session.user.role === "admin"
        ? { _id: templateId }
        : { _id: templateId, hrId: session.user._id }

    const updated = await Template.findOneAndUpdate(
      filter,
      { $set: parsed.data },
      { new: true }
    ).lean()

    if (!updated) {
      return {
        success: false,
        code: "NOT_FOUND",
        message: "Template not found or unauthorized.",
      }
    }

    revalidatePath("/hr/offer-templates")
    revalidatePath("/hr/email-templates")

    return {
      success: true,
      template: JSON.parse(JSON.stringify(updated)),
      message: "Template updated successfully!",
    }
  } catch {
    return {
      success: false,
      code: "SERVER_ERROR",
      message: "Failed to update template.",
    }
  }
}

export async function deleteTemplateAction(templateId: string) {
  await connection()
  try {
    const session = await verifySession(["hr", "admin"])
    if (!session.success) {
      return { success: false, code: session.error, message: session.message }
    }

    if (!mongoose.Types.ObjectId.isValid(templateId)) {
      return {
        success: false,
        code: "VALIDATION_ERROR",
        message: "Invalid template ID.",
      }
    }

    await connectDB()
    const filter =
      session.user.role === "admin"
        ? { _id: templateId }
        : { _id: templateId, hrId: session.user._id }

    const deleted = await Template.findOneAndDelete(filter)
    if (!deleted) {
      return {
        success: false,
        code: "NOT_FOUND",
        message: "Template not found or unauthorized.",
      }
    }

    revalidatePath("/hr/offer-templates")
    revalidatePath("/hr/email-templates")

    return {
      success: true,
      message: "Template deleted successfully!",
    }
  } catch {
    return {
      success: false,
      code: "SERVER_ERROR",
      message: "Failed to delete template.",
    }
  }
}

export async function sendTemplateEmailAction(params: {
  templateId: string
  candidateId: string
  applicationId?: string
  variables?: Record<string, string>
}) {
  await connection()
  try {
    const session = await verifySession(["hr", "admin"])
    if (!session.success) {
      return { success: false, code: session.error, message: session.message }
    }

    if (
      !mongoose.Types.ObjectId.isValid(params.templateId) ||
      !mongoose.Types.ObjectId.isValid(params.candidateId)
    ) {
      return {
        success: false,
        code: "VALIDATION_ERROR",
        message: "Invalid template or candidate identifier.",
      }
    }

    await connectDB()

    const templateFilter =
      session.user.role === "admin"
        ? { _id: params.templateId }
        : { _id: params.templateId, hrId: session.user._id }

    const [template, candidate] = await Promise.all([
      Template.findOne(templateFilter).lean(),
      User.findById(params.candidateId).select("name email").lean(),
    ])

    if (!template) {
      return {
        success: false,
        code: "NOT_FOUND",
        message: "Template not found or unauthorized.",
      }
    }
    if (!candidate) {
      return {
        success: false,
        code: "NOT_FOUND",
        message: "Candidate not found.",
      }
    }

    let applicationDoc: InstanceType<typeof Application> | null = null
    let jobInfo: {
      title?: string
      company?: string
      salary?: { min: number; max: number; currency: string }
      postedBy?: { toString(): string }
    } | null = null

    if (
      params.applicationId &&
      mongoose.Types.ObjectId.isValid(params.applicationId)
    ) {
      applicationDoc = await Application.findById(
        params.applicationId
      ).populate("job", "title company salary postedBy")

      if (applicationDoc && applicationDoc.job) {
        jobInfo = applicationDoc.job as unknown as {
          title?: string
          company?: string
          salary?: { min: number; max: number; currency: string }
          postedBy?: { toString(): string }
        }

        if (
          session.user.role !== "admin" &&
          jobInfo.postedBy &&
          jobInfo.postedBy.toString() !== session.user._id
        ) {
          return {
            success: false,
            code: "FORBIDDEN",
            message: "Forbidden: You do not own this job pipeline.",
          }
        }
      }
    }

    const defaultJobTitle =
      jobInfo?.title ||
      params.variables?.jobTitle ||
      params.variables?.position ||
      "Open Position"
    const defaultPosition =
      params.variables?.position || jobInfo?.title || defaultJobTitle
    const defaultCompany =
      jobInfo?.company || params.variables?.company || "TalentaSync Partner"
    const defaultSalary = jobInfo?.salary
      ? `${jobInfo.salary.currency || "USD"} ${jobInfo.salary.min.toLocaleString()} - ${jobInfo.salary.max.toLocaleString()}`
      : params.variables?.salary || "Competitive"

    const mergedVariables: Record<string, string> = {
      candidateName: candidate.name,
      position: defaultPosition,
      jobTitle: defaultJobTitle,
      company: defaultCompany,
      salary: defaultSalary,
      date: new Date().toLocaleDateString(),
      hrName: session.user.name,
      ...(params.variables || {}),
    }

    const interpolatedSubject = interpolateTemplate(
      template.subject,
      mergedVariables
    )
    const interpolatedBody = interpolateTemplate(template.body, mergedVariables)
    const brandedHtml = buildBrandedEmailHtml(
      interpolatedSubject,
      interpolatedBody
    )

    const mailRes = await sendEmail({
      to: candidate.email,
      subject: interpolatedSubject,
      html: brandedHtml,
      text: interpolatedBody,
    })

    if (!mailRes.success) {
      return {
        success: false,
        code: "EMAIL_ERROR",
        message:
          mailRes.error ||
          "Email could not be sent. Please check SMTP configuration.",
      }
    }

    if (template.templateType === "OfferLetter" && applicationDoc) {
      applicationDoc.status = "offered"
      await applicationDoc.save()
    }

    const notificationMessage =
      template.templateType === "OfferLetter"
        ? `Offer Letter received for ${mergedVariables.jobTitle}`
        : `New message from ${session.user.name}: ${interpolatedSubject}`

    await createNotification({
      recipient: candidate._id.toString(),
      sender: session.user._id,
      message: notificationMessage,
      link: "/candidate/applications",
      type: template.templateType === "OfferLetter" ? "success" : "info",
    })

    revalidatePath("/hr/offer-templates")
    revalidatePath("/hr/email-templates")
    revalidatePath("/hr/applications")
    revalidatePath("/candidate/applications")
    revalidatePath("/candidate/dashboard")

    return {
      success: true,
      simulated: Boolean(mailRes.simulated),
      messageId: mailRes.messageId,
      message: mailRes.simulated
        ? "Candidate notified in-app (SMTP simulated in local mode)."
        : "Email sent and candidate notified successfully!",
    }
  } catch {
    return {
      success: false,
      code: "SERVER_ERROR",
      message: "Failed to send template email.",
    }
  }
}
