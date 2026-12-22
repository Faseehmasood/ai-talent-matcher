"use server"

import mongoose from "mongoose"
import { connection } from "next/server"
import { revalidatePath } from "next/cache"
import connectDB from "@/src/lib/db"
import { verifySession } from "@/src/lib/auth-server"
import { CandidateDocument } from "@/src/models/candidate-document.model"
import { validateResumeDocumentBuffer } from "@/src/lib/validations"
import { uploadOnCloudinary } from "@/src/utils/cloudinary"

export async function uploadCandidateDocumentAction(formData: FormData) {
  await connection()
  try {
    const session = await verifySession(["candidate"])
    if (!session.success) {
      return { success: false, code: session.error, message: session.message }
    }

    const file =
      (formData.get("file") as File | null) ||
      (formData.get("document") as File | null)
    const rawTitle = ((formData.get("title") as string | null) || "").trim()
    const rawIsPrimary = formData.get("isPrimary")
    const requestedPrimary =
      rawIsPrimary === "true" ||
      rawIsPrimary === "1" ||
      rawIsPrimary === "on"

    if (!file || typeof file.arrayBuffer !== "function") {
      return {
        success: false,
        code: "VALIDATION_ERROR",
        message: "Document file is required.",
      }
    }

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    const validation = validateResumeDocumentBuffer(buffer, 5 * 1024 * 1024)
    if (!validation.valid || !validation.fileType) {
      return {
        success: false,
        code: "VALIDATION_ERROR",
        message: validation.message || "Only PDF and DOCX files are allowed.",
      }
    }

    const fileUrl = await uploadOnCloudinary(buffer, file.name)
    if (!fileUrl) {
      return {
        success: false,
        code: "UPLOAD_ERROR",
        message: "Document upload failed. Please try again.",
      }
    }

    await connectDB()
    const existingCount = await CandidateDocument.countDocuments({
      candidateId: session.user._id,
    })

    const shouldBePrimary = existingCount === 0 || requestedPrimary
    if (shouldBePrimary && existingCount > 0) {
      await CandidateDocument.updateMany(
        { candidateId: session.user._id, isPrimary: true },
        { $set: { isPrimary: false } }
      )
    }

    const derivedTitle = (
      rawTitle ||
      file.name.replace(/\.(pdf|docx)$/i, "").trim() ||
      "Resume"
    ).slice(0, 120)

    const createdDoc = await CandidateDocument.create({
      candidateId: session.user._id,
      title: derivedTitle,
      fileName: file.name,
      fileUrl,
      fileType: validation.fileType,
      fileSize: buffer.byteLength,
      isPrimary: shouldBePrimary,
    })

    revalidatePath("/candidate/documents")
    revalidatePath("/candidate/jobs")
    revalidatePath("/candidate/dashboard")

    return {
      success: true,
      document: JSON.parse(JSON.stringify(createdDoc)),
      message: "Document uploaded successfully!",
    }
  } catch {
    return {
      success: false,
      code: "SERVER_ERROR",
      message: "Failed to upload document.",
    }
  }
}

export async function getMyDocumentsAction() {
  await connection()
  try {
    const session = await verifySession(["candidate"])
    if (!session.success) {
      return { success: false, code: session.error, documents: [] }
    }

    await connectDB()
    const documents = await CandidateDocument.find({
      candidateId: session.user._id,
    })
      .sort({ isPrimary: -1, createdAt: -1 })
      .limit(50)
      .lean()

    return {
      success: true,
      documents: JSON.parse(JSON.stringify(documents)),
    }
  } catch {
    return { success: false, code: "SERVER_ERROR", documents: [] }
  }
}

export async function setPrimaryDocumentAction(documentId: string) {
  await connection()
  try {
    const session = await verifySession(["candidate"])
    if (!session.success) {
      return { success: false, code: session.error, message: session.message }
    }

    if (!mongoose.Types.ObjectId.isValid(documentId)) {
      return {
        success: false,
        code: "VALIDATION_ERROR",
        message: "Invalid document ID.",
      }
    }

    await connectDB()
    const targetDoc = await CandidateDocument.findOne({
      _id: documentId,
      candidateId: session.user._id,
    })

    if (!targetDoc) {
      return {
        success: false,
        code: "NOT_FOUND",
        message: "Document not found.",
      }
    }

    await CandidateDocument.updateMany(
      { candidateId: session.user._id, _id: { $ne: targetDoc._id } },
      { $set: { isPrimary: false } }
    )

    targetDoc.isPrimary = true
    await targetDoc.save()

    revalidatePath("/candidate/documents")
    revalidatePath("/candidate/jobs")
    revalidatePath("/candidate/dashboard")

    return {
      success: true,
      document: JSON.parse(JSON.stringify(targetDoc)),
      message: "Primary document updated!",
    }
  } catch {
    return {
      success: false,
      code: "SERVER_ERROR",
      message: "Failed to update primary document.",
    }
  }
}

export async function deleteCandidateDocumentAction(documentId: string) {
  await connection()
  try {
    const session = await verifySession(["candidate"])
    if (!session.success) {
      return { success: false, code: session.error, message: session.message }
    }

    if (!mongoose.Types.ObjectId.isValid(documentId)) {
      return {
        success: false,
        code: "VALIDATION_ERROR",
        message: "Invalid document ID.",
      }
    }

    await connectDB()
    const deleted = await CandidateDocument.findOneAndDelete({
      _id: documentId,
      candidateId: session.user._id,
    })

    if (!deleted) {
      return {
        success: false,
        code: "NOT_FOUND",
        message: "Document not found.",
      }
    }

    if (deleted.isPrimary) {
      const latestRemaining = await CandidateDocument.findOne({
        candidateId: session.user._id,
      }).sort({ createdAt: -1 })
      if (latestRemaining) {
        latestRemaining.isPrimary = true
        await latestRemaining.save()
      }
    }

    revalidatePath("/candidate/documents")
    revalidatePath("/candidate/jobs")
    revalidatePath("/candidate/dashboard")

    return {
      success: true,
      message: "Document deleted successfully!",
    }
  } catch {
    return {
      success: false,
      code: "SERVER_ERROR",
      message: "Failed to delete document.",
    }
  }
}
