"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  CheckCircle2,
  XCircle,
  Loader2,
  AlertCircle,
} from "lucide-react"
import {
  adminApproveJobAction,
  adminRejectJobAction,
} from "@/src/actions/job.actions"
import { JobDetailModal } from "./JobDetailModal"
import { AdminDeleteJobModal } from "./AdminDeleteJobModal"

type FilterTab = "all" | "pending" | "active" | "rejected" | "closed"

export function AdminJobsTable({ jobs }: { jobs: any[] }) {
  const [mounted, setMounted] = useState(false)
  const [activeTab, setActiveTab] = useState<FilterTab>("all")
  const [approvingId, setApprovingId] = useState<string | null>(null)
  const [rejectTarget, setRejectTarget] = useState<any | null>(null)
  const [rejectReason, setRejectReason] = useState("")
  const [rejecting, setRejecting] = useState(false)
  const [rejectError, setRejectError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{
    type: "success" | "error"
    text: string
  } | null>(null)

  const router = useRouter()

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <div className="p-20 text-center text-muted-foreground animate-pulse font-medium">
        Synchronizing global directory...
      </div>
    )
  }

  const counts = {
    all: jobs.length,
    pending: jobs.filter((j) => j.status === "pending").length,
    active: jobs.filter((j) => j.status === "active").length,
    rejected: jobs.filter((j) => j.status === "rejected").length,
    closed: jobs.filter((j) => j.status === "closed").length,
  }

  const tabs: Array<{ key: FilterTab; label: string; count: number }> = [
    { key: "all", label: "All", count: counts.all },
    { key: "pending", label: "Pending Approval", count: counts.pending },
    { key: "active", label: "Approved (Active)", count: counts.active },
    { key: "rejected", label: "Rejected", count: counts.rejected },
    { key: "closed", label: "Closed", count: counts.closed },
  ]

  const filteredJobs =
    activeTab === "all"
      ? jobs
      : jobs.filter((job) => job.status === activeTab)

  const statusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return {
          className:
            "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
          label: "Pending",
        }
      case "active":
        return {
          className:
            "bg-green-100 text-green-700 dark:bg-green-950/60 dark:text-green-300",
          label: "Approved",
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
          label: status,
        }
    }
  }

  const handleApprove = async (job: any) => {
    setApprovingId(job._id)
    setFeedback(null)
    try {
      const res = await adminApproveJobAction(job._id)
      if (res.success) {
        setFeedback({
          type: "success",
          text: res.message || `"${job.title}" approved and published live.`,
        })
        router.refresh()
      } else {
        setFeedback({
          type: "error",
          text: res.message || "Failed to approve job.",
        })
      }
    } catch {
      setFeedback({
        type: "error",
        text: "Unexpected server error while approving job.",
      })
    } finally {
      setApprovingId(null)
    }
  }

  const openRejectModal = (job: any) => {
    setRejectTarget(job)
    setRejectReason(job.rejectionReason || "")
    setRejectError(null)
  }

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rejectTarget) return
    const trimmed = rejectReason.trim()
    if (trimmed.length < 3) {
      setRejectError("Please enter a rejection reason (at least 3 characters).")
      return
    }

    setRejecting(true)
    setRejectError(null)
    setFeedback(null)

    try {
      const res = await adminRejectJobAction(rejectTarget._id, trimmed)
      if (res.success) {
        setFeedback({
          type: "success",
          text:
            res.message ||
            `"${rejectTarget.title}" rejected and recruiter notified.`,
        })
        setRejectTarget(null)
        setRejectReason("")
        router.refresh()
      } else {
        setRejectError(res.message || "Failed to reject job.")
      }
    } catch {
      setRejectError("Unexpected error while rejecting job.")
    } finally {
      setRejecting(false)
    }
  }

  return (
    <div className="space-y-0">
      {/* Filter Tabs Header */}
      <div className="p-4 sm:px-6 border-b border-border bg-muted/15 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {tabs.map((tab) => {
            const isSelected = activeTab === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  isSelected
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-background border border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                    isSelected
                      ? "bg-primary-foreground/20 text-primary-foreground"
                      : "bg-muted text-foreground"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            )
          })}
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-2xl text-xs font-semibold flex items-center justify-between gap-2 border ${
              feedback.type === "success"
                ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                : "bg-destructive/10 border-destructive/20 text-destructive"
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-[11px] font-bold underline opacity-80 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <Table>
          <TableHeader className="bg-muted/30">
            <TableRow>
              <TableHead className="font-bold px-6 py-4 text-xs uppercase tracking-widest">
                Job Details
              </TableHead>
              <TableHead className="font-bold text-xs uppercase tracking-widest">
                Posted By (HR)
              </TableHead>
              <TableHead className="font-bold text-xs uppercase tracking-widest">
                Current Status
              </TableHead>
              <TableHead className="text-right px-8 font-bold text-xs uppercase tracking-widest">
                Action
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredJobs.length > 0 ? (
              filteredJobs.map((job) => {
                const badge = statusBadge(job.status)
                const canApprove =
                  job.status === "pending" || job.status === "rejected"
                const canReject =
                  job.status === "pending" || job.status === "active"
                const isApproving = approvingId === job._id

                return (
                  <TableRow
                    key={job._id}
                    className="border-border hover:bg-muted/5 transition-colors"
                  >
                    <TableCell className="px-6 py-4">
                      <div className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-foreground">
                            {job.title}
                          </span>
                          {job.experienceLevel && (
                            <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary text-[9px] font-black uppercase tracking-wider">
                              {job.experienceLevel}
                            </span>
                          )}
                          {job.jobType && (
                            <span className="px-2 py-0.5 rounded-md bg-muted text-muted-foreground text-[9px] font-bold uppercase">
                              {job.jobType}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-muted-foreground uppercase font-medium">
                          {job.company} &bull; {job.location}
                        </span>
                        {job.status === "rejected" && job.rejectionReason && (
                          <span className="text-[11px] text-red-600 dark:text-red-400 font-medium mt-0.5">
                            Rejection reason: {job.rejectionReason}
                          </span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="w-7 h-7 border border-border">
                          <AvatarFallback className="text-[8px] font-bold bg-primary/5 text-primary">
                            {job.postedBy?.name
                              ?.substring(0, 2)
                              .toUpperCase() || "HR"}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-foreground">
                            {job.postedBy?.name || "Unknown HR"}
                          </span>
                          <span className="text-[9px] text-muted-foreground">
                            {job.postedBy?.email}
                          </span>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <Badge
                        className={`rounded-lg px-2.5 py-0.5 text-[9px] font-black uppercase border-0 ${badge.className}`}
                      >
                        {badge.label}
                      </Badge>
                    </TableCell>

                    <TableCell className="text-right px-6">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        {canApprove && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isApproving}
                            onClick={() => handleApprove(job)}
                            className="h-8 rounded-xl text-xs font-bold border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 gap-1"
                          >
                            {isApproving ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            Approve
                          </Button>
                        )}

                        {canReject && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openRejectModal(job)}
                            className="h-8 rounded-xl text-xs font-bold border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </Button>
                        )}

                        <JobDetailModal job={job} />
                        <AdminDeleteJobModal job={job} />
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })
            ) : (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="text-center py-24 text-muted-foreground italic"
                >
                  No job postings match the selected status filter.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Reject Job Modal */}
      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setRejectTarget(null)
            setRejectReason("")
            setRejectError(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-[480px] rounded-[2rem] border-border shadow-2xl">
          <form onSubmit={handleConfirmReject} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-xl font-black tracking-tight text-foreground">
                Reject Job Posting
              </DialogTitle>
              <DialogDescription className="text-xs font-medium">
                Provide feedback for{" "}
                <span className="font-bold text-foreground">
                  &ldquo;{rejectTarget?.title}&rdquo;
                </span>{" "}
                so the HR recruiter can revise and resubmit it.
              </DialogDescription>
            </DialogHeader>

            {rejectError && (
              <div className="p-3 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="font-semibold">{rejectError}</span>
              </div>
            )}

            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                Rejection Reason (min 3 characters)
              </Label>
              <Textarea
                required
                minLength={3}
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Salary range and required tech stack need clarification before publishing."
                className="rounded-2xl border-border/60"
              />
            </div>

            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRejectTarget(null)}
                className="rounded-xl font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={rejecting || rejectReason.trim().length < 3}
                className="rounded-xl font-black gap-1.5"
              >
                {rejecting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Rejecting...
                  </>
                ) : (
                  "Confirm Rejection"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
