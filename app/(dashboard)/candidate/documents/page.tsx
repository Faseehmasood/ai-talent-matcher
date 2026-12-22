import { getMyDocumentsAction } from "@/src/actions/document.actions"
import { CandidateDocumentsClient } from "@/components/dashboard/CandidateDocumentsClient"
import { redirect } from "next/navigation"

export const revalidate = 0

export default async function CandidateDocumentsPage() {
  const response = await getMyDocumentsAction()

  if (!response.success) {
    if (
      response.code === "UNAUTHORIZED" ||
      response.code === "TOKEN_EXPIRED" ||
      response.code === "ACCOUNT_SUSPENDED" ||
      response.code === "FORBIDDEN"
    ) {
      redirect("/login")
    }
    throw new Error("Failed to load candidate documents")
  }

  return (
    <CandidateDocumentsClient initialDocuments={response.documents || []} />
  )
}
