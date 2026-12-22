import { redirect } from "next/navigation"
import { getMyTemplatesAction } from "@/src/actions/template.actions"
import { getHRApplicationsAction } from "@/src/actions/application.actions"
import { TemplateManagerClient } from "@/components/dashboard/TemplateManagerClient"

export const revalidate = 0

export default async function HROfferTemplatesPage() {
  const [templatesRes, appsRes] = await Promise.all([
    getMyTemplatesAction("OfferLetter"),
    getHRApplicationsAction(),
  ])

  if (!templatesRes.success) {
    if (
      templatesRes.code === "UNAUTHORIZED" ||
      templatesRes.code === "TOKEN_EXPIRED" ||
      templatesRes.code === "ACCOUNT_SUSPENDED" ||
      templatesRes.code === "FORBIDDEN"
    ) {
      redirect("/hr/login")
    }
  }

  return (
    <TemplateManagerClient
      templateType="OfferLetter"
      initialTemplates={templatesRes.templates || []}
      applications={appsRes.success ? appsRes.applications || [] : []}
    />
  )
}
