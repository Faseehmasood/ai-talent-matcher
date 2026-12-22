import { getDashboardStatsAction } from "@/src/actions/stats.actions"
import { getRecommendedJobsAction } from "@/src/actions/candidate.actions"
import { getMyDocumentsAction } from "@/src/actions/document.actions"
import { StatsCard } from "@/components/dashboard/StatsCard"
import { CandidateRecentApps } from "@/components/dashboard/CandidateRecentApps"
import { RecommendedJobsSection } from "@/components/dashboard/RecommendedJobsSection"
import { Briefcase, Clock, CheckCircle, XCircle } from "lucide-react"
import { redirect } from "next/navigation"

export const revalidate = 0

export default async function CandidateDashboardPage() {
  const [response, recsResponse, docsResponse] = await Promise.all([
    getDashboardStatsAction(),
    getRecommendedJobsAction(4),
    getMyDocumentsAction(),
  ])

  if (!response.success) {
    if (
      response.code === "UNAUTHORIZED" ||
      response.code === "TOKEN_EXPIRED" ||
      response.code === "ACCOUNT_SUSPENDED" ||
      response.code === "FORBIDDEN"
    ) {
      redirect("/login")
    }
    throw new Error(response.code || "Failed to load stats")
  }

  const { totalApplied, shortlisted, pending, rejected } = response.stats || {
    totalApplied: 0,
    shortlisted: 0,
    pending: 0,
    rejected: 0,
  }

  const recentApplications = response.recentApplications || []
  const savedDocuments = docsResponse.success ? docsResponse.documents || [] : []

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          My Dashboard
        </h1>
        <p className="text-muted-foreground text-sm">
          Quick overview of your application status and AI job matches.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Total Applied"
          value={totalApplied ?? 0}
          icon={Briefcase}
        />
        <StatsCard
          title="Shortlisted"
          value={shortlisted ?? 0}
          icon={CheckCircle}
        />
        <StatsCard
          title="In Review (Pending)"
          value={pending ?? 0}
          icon={Clock}
        />
        <StatsCard
          title="Rejected"
          value={rejected ?? 0}
          icon={XCircle}
        />
      </div>

      <RecommendedJobsSection
        recommendations={recsResponse.recommendations || []}
        profileIncomplete={recsResponse.profileIncomplete}
        message={recsResponse.message}
        savedDocuments={savedDocuments}
      />

      <CandidateRecentApps applications={recentApplications} />
    </div>
  )
}
