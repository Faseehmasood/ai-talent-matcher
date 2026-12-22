"use client"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Eye,
  MapPin,
  Briefcase,
  DollarSign,
  Calendar,
  Layers,
  CheckCircle2,
  AlertTriangle,
  GraduationCap,
} from "lucide-react"

interface JobDetailProps {
  job: any
}

export function JobDetailModal({ job }: JobDetailProps) {
  if (!job) return null

  const getStatusStyle = (status: string) => {
    switch (status) {
      case "pending":
        return {
          className:
            "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
          label: "Pending Approval",
        }
      case "active":
        return {
          className:
            "bg-green-100 text-green-700 dark:bg-green-950/60 dark:text-green-300",
          label: "Approved (Active)",
        }
      case "rejected":
        return {
          className:
            "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300",
          label: "Rejected",
        }
      case "closed":
        return {
          className:
            "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
          label: "Closed",
        }
      case "draft":
        return {
          className:
            "bg-yellow-100 text-yellow-700 dark:bg-yellow-950/60 dark:text-yellow-300",
          label: "Draft",
        }
      default:
        return {
          className: "bg-muted text-muted-foreground",
          label: status || "Unknown",
        }
    }
  }

  const statusMeta = getStatusStyle(job.status)

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-full hover:bg-primary/5 hover:text-primary transition-all"
        >
          <Eye className="w-4 h-4" />
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-[600px] rounded-[2rem] border-border shadow-2xl p-0 overflow-hidden max-h-[90vh] overflow-y-auto">
        <div className="bg-primary/5 p-6 sm:p-8 border-b border-border/50">
          <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className="rounded-lg border-primary/20 text-primary uppercase text-[10px] tracking-[0.2em] font-bold px-3"
              >
                {job.jobType}
              </Badge>
              {job.experienceLevel && (
                <Badge
                  variant="outline"
                  className="rounded-lg border-border bg-background text-foreground uppercase text-[10px] tracking-wider font-bold px-2.5 flex items-center gap-1"
                >
                  <GraduationCap className="w-3 h-3 text-primary" />
                  {job.experienceLevel} level
                </Badge>
              )}
            </div>

            <Badge
              className={`rounded-full px-3 py-1 border-0 text-[10px] font-black uppercase ${statusMeta.className}`}
            >
              {statusMeta.label}
            </Badge>
          </div>
          <DialogHeader>
            <DialogTitle className="text-2xl sm:text-3xl font-black tracking-tight text-foreground text-left">
              {job.title}
            </DialogTitle>
            <div className="flex items-center gap-2 text-muted-foreground mt-2 font-medium">
              <Briefcase className="w-4 h-4 text-primary" />
              <span>{job.company}</span>
            </div>
          </DialogHeader>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {job.status === "rejected" && job.rejectionReason && (
            <div className="p-4 rounded-2xl bg-destructive/10 border border-destructive/25 text-destructive space-y-1">
              <p className="text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> Admin Rejection Reason
              </p>
              <p className="text-xs font-semibold leading-relaxed">
                {job.rejectionReason}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-muted/40 border border-border/50 space-y-1">
              <p className="text-[10px] uppercase font-black text-muted-foreground tracking-widest flex items-center gap-1.5">
                <MapPin className="w-3 h-3" /> Location
              </p>
              <p className="text-sm font-bold text-foreground">
                {job.location}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-muted/40 border border-border/50 space-y-1">
              <p className="text-[10px] uppercase font-black text-muted-foreground tracking-widest flex items-center gap-1.5">
                <DollarSign className="w-3 h-3" /> Monthly Salary
              </p>
              <p className="text-sm font-bold text-foreground">
                {job.salary?.min?.toLocaleString()} -{" "}
                {job.salary?.max?.toLocaleString()}{" "}
                {job.salary?.currency || "PKR"}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-bold flex items-center gap-2 text-primary">
              <Layers className="w-4 h-4" /> Role Description
            </h4>
            <div className="text-sm text-muted-foreground leading-relaxed bg-muted/20 p-5 rounded-2xl border border-border/40 whitespace-pre-line">
              {job.description ||
                "No detailed description provided for this role."}
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-bold flex items-center gap-2 text-primary">
              <CheckCircle2 className="w-4 h-4" /> Required Expertise
            </h4>
            <div className="flex flex-wrap gap-2">
              {job.skills && job.skills.length > 0 ? (
                job.skills.map((skill: string) => (
                  <Badge
                    key={skill}
                    variant="secondary"
                    className="rounded-xl px-4 py-1.5 bg-background border-border hover:border-primary/30 transition-colors font-semibold text-xs"
                  >
                    {skill}
                  </Badge>
                ))
              ) : (
                <span className="text-xs text-muted-foreground italic">
                  No skills specified.
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="px-6 sm:px-8 py-4 bg-muted/30 border-t border-border/50 flex justify-between items-center">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-tighter">
            Post ID: {job._id?.toString().substring(0, 8)}...
          </span>
          <div className="flex items-center gap-1 text-[10px] font-bold text-muted-foreground uppercase tracking-tighter">
            <Calendar className="w-3 h-3" /> Posted:{" "}
            {job.createdAt
              ? new Date(job.createdAt).toLocaleDateString()
              : "N/A"}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
