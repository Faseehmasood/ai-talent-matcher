"use client"

import Link from "next/link"
import { JobViewAndApplyModal } from "@/components/dashboard/JobViewAndApplyModal"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Sparkles,
  MapPin,
  Briefcase,
  DollarSign,
  GraduationCap,
  UserCircle,
  FileText,
  CheckCircle2,
} from "lucide-react"
import type { RecommendedJobItem } from "@/src/services/job-recommendation.service"

interface RecommendedJobsSectionProps {
  recommendations: RecommendedJobItem[]
  profileIncomplete?: boolean
  message?: string
  savedDocuments?: any[]
}

export function RecommendedJobsSection({
  recommendations = [],
  profileIncomplete = false,
  message,
  savedDocuments = [],
}: RecommendedJobsSectionProps) {
  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h2 className="text-xl font-black tracking-tight text-foreground flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            AI Recommended Jobs For You
          </h2>
          <p className="text-xs text-muted-foreground">
            Personalised job matches ranked against your skills, bio, and uploaded resume vectors.
          </p>
        </div>

        <Badge
          variant="outline"
          className="w-fit rounded-xl px-3 py-1 text-[10px] font-black uppercase tracking-wider border-primary/30 bg-primary/5 text-primary gap-1.5"
        >
          <Sparkles className="w-3 h-3" />
          Gemini Hybrid RAG Engine
        </Badge>
      </div>

      {profileIncomplete ? (
        <Card className="rounded-3xl border-dashed border-primary/30 bg-primary/5 shadow-sm">
          <CardContent className="p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-sm font-black text-foreground">
                {message || "Complete your profile to get personalised job recommendations."}
              </p>
              <p className="text-xs text-muted-foreground">
                Add your technical skills and headline bio, or upload your primary resume in your Documents Vault to unlock AI job matching.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button asChild size="sm" className="rounded-xl font-bold gap-1.5">
                <Link href="/candidate/profile">
                  <UserCircle className="w-4 h-4" /> Complete Profile
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="rounded-xl font-bold gap-1.5 bg-background">
                <Link href="/candidate/documents">
                  <FileText className="w-4 h-4" /> Upload Resume
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : recommendations.length === 0 ? (
        <Card className="rounded-3xl border-dashed border-border bg-muted/15">
          <CardContent className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-muted-foreground">
              No active job recommendations available right now — check back soon or browse all openings.
            </p>
            <Button asChild variant="outline" size="sm" className="rounded-xl font-bold mt-2">
              <Link href="/candidate/jobs">Browse All Jobs</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {recommendations.map((rec) => {
            const salaryLabel =
              rec.salary?.min || rec.salary?.max
                ? `${rec.salary.min?.toLocaleString() || 0} - ${
                    rec.salary.max?.toLocaleString() || 0
                  } ${rec.salary.currency || "PKR"}`
                : "Competitive"

            return (
              <Card
                key={rec._id}
                className="rounded-3xl border-border bg-card shadow-sm hover:border-primary/40 transition-all flex flex-col justify-between overflow-hidden"
              >
                <div>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3 w-full min-w-0">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary font-black text-lg flex items-center justify-center shrink-0">
                          {rec.company?.substring(0, 1).toUpperCase() || "T"}
                        </div>
                        <div className="min-w-0 flex-1">
                          <CardTitle className="text-base font-bold leading-snug line-clamp-1">
                            {rec.title}
                          </CardTitle>
                          <p className="text-xs text-muted-foreground font-semibold flex items-center gap-1.5 truncate">
                            <Briefcase className="w-3.5 h-3.5 shrink-0 text-primary" />
                            {rec.company}
                          </p>
                        </div>
                      </div>

                      <Badge
                        className={`shrink-0 rounded-xl px-2.5 py-1 text-[10px] font-black uppercase border-0 ${
                          rec.matchScore >= 75
                            ? "bg-emerald-600 text-white"
                            : "bg-primary text-primary-foreground"
                        }`}
                      >
                        {rec.matchScore}% AI Match
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3 pt-0">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-primary" /> {rec.location}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <DollarSign className="w-3.5 h-3.5 text-primary" /> {salaryLabel}
                      </span>
                      <span className="inline-flex items-center gap-1 capitalize">
                        <GraduationCap className="w-3.5 h-3.5 text-primary" />{" "}
                        {rec.experienceLevel || "mid"} • {rec.jobType}
                      </span>
                    </div>

                    {rec.matchReason && (
                      <div className="p-3 rounded-2xl bg-primary/5 border border-primary/15 text-xs text-foreground/90 leading-relaxed">
                        <span className="font-black text-[10px] uppercase tracking-wider text-primary block mb-0.5">
                          Why AI Picked This Role
                        </span>
                        {rec.matchReason}
                      </div>
                    )}

                    {rec.matchedSkills?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {rec.matchedSkills.slice(0, 6).map((skill) => (
                          <span
                            key={skill}
                            className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-lg bg-emerald-100/80 text-emerald-800"
                          >
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </div>

                <CardFooter className="bg-muted/25 border-t border-border/60 p-4">
                  <JobViewAndApplyModal
                    job={rec}
                    savedDocuments={savedDocuments}
                    alreadyApplied={rec.alreadyApplied}
                  />
                </CardFooter>
              </Card>
            )
          })}
        </div>
      )}
    </section>
  )
}
