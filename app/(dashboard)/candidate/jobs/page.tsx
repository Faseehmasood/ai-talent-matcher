import { getAllActiveJobsAction } from "@/src/actions/job.actions"
import { getMyDocumentsAction } from "@/src/actions/document.actions"
import { getMyApplicationsAction } from "@/src/actions/candidate.actions"
import { JobViewAndApplyModal } from "@/components/dashboard/JobViewAndApplyModal"
import {
  MapPin,
  Briefcase,
  DollarSign,
  Clock,
  Search,
  GraduationCap,
  RotateCcw,
} from "lucide-react"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"

export const revalidate = 0

export default async function CandidateJobsPage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string
    jobType?: string
    location?: string
    experienceLevel?: string
    minSalary?: string
  }>
}) {
  const params = await searchParams
  const search = params?.search || ""
  const jobType = params?.jobType || "all"
  const location = params?.location || ""
  const experienceLevel = params?.experienceLevel || "all"
  const minSalaryRaw = params?.minSalary || ""
  const minSalaryNum = Number(minSalaryRaw)

  const hasActiveFilters = Boolean(
    search.trim() ||
      jobType !== "all" ||
      location.trim() ||
      experienceLevel !== "all" ||
      (minSalaryRaw && minSalaryNum > 0)
  )

  const [response, docsResponse, appsResponse] = await Promise.all([
    getAllActiveJobsAction(search, jobType, {
      location: location.trim() || undefined,
      experienceLevel: experienceLevel !== "all" ? experienceLevel : undefined,
      minSalary: Number.isFinite(minSalaryNum) && minSalaryNum > 0 ? minSalaryNum : undefined,
    }),
    getMyDocumentsAction(),
    getMyApplicationsAction(),
  ])

  if (!response.success) {
    throw new Error("Failed to load platform jobs")
  }

  const jobs = response.jobs || []
  const savedDocuments = docsResponse.success ? docsResponse.documents || [] : []
  const appliedJobIds = new Set(
    (appsResponse.success ? appsResponse.applications || [] : []).map(
      (app: any) => String(app.job?._id || app.job)
    )
  )

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-black tracking-tight text-foreground">
          Explore Opportunities
        </h1>
        <p className="text-muted-foreground text-sm">
          Search and filter approved job openings from verified recruiters.
        </p>
      </div>

      {/* SRS FR 3.2.4 Keyword Search & Attribute Filter Bar */}
      <form
        method="GET"
        action="/candidate/jobs"
        className="p-4 sm:p-5 rounded-3xl border border-border bg-card shadow-sm space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative sm:col-span-2 lg:col-span-2">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              name="search"
              defaultValue={search}
              placeholder="Search title, company, or skills..."
              className="h-11 pl-10 rounded-xl border-border/60"
            />
          </div>

          <select
            name="jobType"
            defaultValue={jobType}
            className="h-11 px-3 rounded-xl bg-background border border-border/60 text-sm font-medium"
          >
            <option value="all">All Job Types</option>
            <option value="full-time">Full-time</option>
            <option value="part-time">Part-time</option>
            <option value="contract">Contract</option>
            <option value="remote">Remote</option>
            <option value="hybrid">Hybrid</option>
          </select>

          <select
            name="experienceLevel"
            defaultValue={experienceLevel}
            className="h-11 px-3 rounded-xl bg-background border border-border/60 text-sm font-medium"
          >
            <option value="all">All Experience Levels</option>
            <option value="entry">Entry Level</option>
            <option value="mid">Mid Level</option>
            <option value="senior">Senior</option>
            <option value="lead">Lead / Principal</option>
          </select>

          <Input
            name="location"
            defaultValue={location}
            placeholder="Location (e.g. Remote, Lahore)"
            className="h-11 rounded-xl border-border/60"
          />
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
          <div className="w-full sm:w-56">
            <Input
              name="minSalary"
              type="number"
              min={0}
              defaultValue={minSalaryRaw}
              placeholder="Minimum Salary"
              className="h-10 rounded-xl border-border/60 text-xs"
            />
          </div>

          <div className="flex items-center gap-2 justify-end">
            {hasActiveFilters && (
              <Button
                asChild
                type="button"
                variant="ghost"
                size="sm"
                className="rounded-xl font-bold gap-1.5 text-xs"
              >
                <Link href="/candidate/jobs">
                  <RotateCcw className="w-3.5 h-3.5" /> Reset Filters
                </Link>
              </Button>
            )}
            <Button type="submit" size="sm" className="rounded-xl font-bold px-6 h-10 gap-1.5">
              <Search className="w-3.5 h-3.5" /> Search Jobs
            </Button>
          </div>
        </div>
      </form>

      {/* Active Jobs Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {jobs.length > 0 ? (
          jobs.map((job: any) => {
            const isApplied = appliedJobIds.has(String(job._id))
            return (
              <Card
                key={job._id}
                className="rounded-[2.5rem] border-border overflow-hidden hover:border-primary/50 transition-all group bg-card shadow-sm flex flex-col justify-between"
              >
                <div>
                  <CardHeader className="flex flex-row items-start justify-between gap-4 pb-2">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center font-black text-primary text-xl shadow-inner shrink-0">
                        {job.company?.substring(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <CardTitle className="text-xl font-bold group-hover:text-primary transition-colors truncate">
                          {job.title}
                        </CardTitle>
                        <p className="text-sm text-muted-foreground font-medium flex items-center gap-1.5 truncate">
                          <Briefcase className="w-3.5 h-3.5 shrink-0" /> {job.company}
                        </p>
                      </div>
                    </div>

                    {job.experienceLevel && (
                      <Badge
                        variant="outline"
                        className="rounded-xl text-[10px] font-black uppercase border-primary/25 text-primary shrink-0 gap-1"
                      >
                        <GraduationCap className="w-3 h-3" />
                        {job.experienceLevel}
                      </Badge>
                    )}
                  </CardHeader>

                  <CardContent className="space-y-4 pt-3">
                    <div className="grid grid-cols-2 gap-y-3 border-t border-border/40 pt-4">
                      <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                        <MapPin className="w-4 h-4 text-primary shrink-0" />
                        <span className="truncate">{job.location}</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                        <Clock className="w-4 h-4 text-primary shrink-0" />
                        {new Date(job.createdAt).toLocaleDateString()}
                      </div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                        <DollarSign className="w-4 h-4 text-primary shrink-0" />
                        <span className="truncate">
                          {job.salary?.min?.toLocaleString()} -{" "}
                          {job.salary?.max?.toLocaleString()}{" "}
                          {job.salary?.currency || "PKR"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground capitalize">
                        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse shrink-0" />
                        {job.jobType}
                      </div>
                    </div>

                    {Array.isArray(job.skills) && job.skills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {job.skills.slice(0, 5).map((s: string) => (
                          <Badge
                            key={s}
                            variant="secondary"
                            className="rounded-lg text-[10px] font-bold uppercase bg-muted/70 text-muted-foreground border-0"
                          >
                            {s}
                          </Badge>
                        ))}
                        {job.skills.length > 5 && (
                          <span className="text-[10px] font-bold text-primary self-center">
                            +{job.skills.length - 5} more
                          </span>
                        )}
                      </div>
                    )}
                  </CardContent>
                </div>

                <CardFooter className="bg-muted/30 border-t border-border p-4">
                  <JobViewAndApplyModal
                    job={job}
                    savedDocuments={savedDocuments}
                    alreadyApplied={isApplied}
                  />
                </CardFooter>
              </Card>
            )
          })
        ) : (
          <div className="col-span-full text-center py-24 bg-muted/20 rounded-[3rem] border border-dashed border-border space-y-3">
            <p className="text-muted-foreground font-semibold">
              No jobs match your search criteria.
            </p>
            {hasActiveFilters && (
              <Button asChild variant="outline" size="sm" className="rounded-xl font-bold">
                <Link href="/candidate/jobs">Clear All Filters</Link>
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
