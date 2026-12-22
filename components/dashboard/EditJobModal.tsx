"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { updateJobAction } from "@/src/actions/job.actions"
import { UpdateJobInput } from "@/src/lib/validations"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Edit3, AlertCircle, Info, Loader2 } from "lucide-react"

type EditableStatus = "pending" | "active" | "rejected" | "closed" | "draft"

export function EditJobModal({ job }: { job: any }) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const router = useRouter()

  const requiresAdminApproval =
    job.status === "pending" || job.status === "rejected"

  const initialStatus: EditableStatus = requiresAdminApproval
    ? "pending"
    : (job.status || "active")

  const [formData, setFormData] = useState({
    title: job.title || "",
    company: job.company || "",
    location: job.location || "",
    jobType: (job.jobType || "full-time") as
      | "full-time"
      | "part-time"
      | "contract"
      | "remote"
      | "hybrid",
    experienceLevel: (job.experienceLevel || "mid") as
      | "entry"
      | "mid"
      | "senior"
      | "lead",
    minSalary: job.salary?.min ?? "",
    maxSalary: job.salary?.max ?? "",
    description: job.description || "",
    status: initialStatus,
    skills: Array.isArray(job.skills) ? job.skills.join(", ") : "",
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setErrorMessage(null)

    const safeStatus: EditableStatus =
      requiresAdminApproval && formData.status === "active"
        ? "pending"
        : formData.status

    const finalUpdates: UpdateJobInput = {
      title: formData.title.trim(),
      company: formData.company.trim() || undefined,
      location: formData.location.trim(),
      jobType: formData.jobType,
      experienceLevel: formData.experienceLevel,
      description: formData.description.trim(),
      status: safeStatus,
      salary: {
        min: Number(formData.minSalary) || 0,
        max: Number(formData.maxSalary) || 0,
        currency: job.salary?.currency || "PKR",
      },
      skills: formData.skills
        .split(",")
        .map((s: string) => s.trim())
        .filter(Boolean),
    }

    try {
      const response = await updateJobAction(job._id, finalUpdates)
      if (response.success) {
        setOpen(false)
        router.refresh()
      } else {
        setErrorMessage(response.message || "Failed to update job")
      }
    } catch {
      setErrorMessage("Unexpected error while updating job.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        setOpen(val)
        setErrorMessage(null)
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-full hover:bg-muted"
        >
          <Edit3 className="w-4 h-4 text-blue-500" />
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-[600px] rounded-3xl max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold">
              Edit Job Posting
            </DialogTitle>
          </DialogHeader>

          {requiresAdminApproval && (
            <div className="mt-4 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold">
                  {job.status === "rejected"
                    ? "Rejected Listing — Resubmission Mode"
                    : "Pending Admin Approval"}
                </p>
                <p className="leading-relaxed opacity-90">
                  Saving changes will resubmit this job listing to an
                  Administrator for approval before it becomes active.
                </p>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="mt-4 p-3.5 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-semibold">{errorMessage}</span>
            </div>
          )}

          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Job Title</Label>
                <Input
                  required
                  value={formData.title}
                  onChange={(e) =>
                    setFormData({ ...formData, title: e.target.value })
                  }
                  className="rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <Label>Company</Label>
                <Input
                  required
                  value={formData.company}
                  onChange={(e) =>
                    setFormData({ ...formData, company: e.target.value })
                  }
                  className="rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1">
                <Label>Location</Label>
                <Input
                  required
                  value={formData.location}
                  onChange={(e) =>
                    setFormData({ ...formData, location: e.target.value })
                  }
                  className="rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <Label>Job Type</Label>
                <select
                  value={formData.jobType}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      jobType: e.target.value as typeof formData.jobType,
                    })
                  }
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="full-time">Full-time</option>
                  <option value="part-time">Part-time</option>
                  <option value="contract">Contract</option>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </div>

              <div className="space-y-1">
                <Label>Experience Level</Label>
                <select
                  value={formData.experienceLevel}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      experienceLevel: e.target
                        .value as typeof formData.experienceLevel,
                    })
                  }
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="entry">Entry Level</option>
                  <option value="mid">Mid Level</option>
                  <option value="senior">Senior Level</option>
                  <option value="lead">Lead / Principal</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Min Salary</Label>
                <Input
                  type="number"
                  min={0}
                  value={formData.minSalary}
                  onChange={(e) =>
                    setFormData({ ...formData, minSalary: e.target.value })
                  }
                  className="rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <Label>Max Salary</Label>
                <Input
                  type="number"
                  min={0}
                  value={formData.maxSalary}
                  onChange={(e) =>
                    setFormData({ ...formData, maxSalary: e.target.value })
                  }
                  className="rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Required Skills (comma-separated)</Label>
              <Input
                value={formData.skills}
                onChange={(e) =>
                  setFormData({ ...formData, skills: e.target.value })
                }
                placeholder="React, TypeScript, Node.js"
                className="rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <Label>Job Description</Label>
              <Textarea
                rows={4}
                required
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                className="rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <Label>Job Status</Label>
              {requiresAdminApproval ? (
                <select
                  value={formData.status}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      status: e.target.value as EditableStatus,
                    })
                  }
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="pending">
                    Submit for Admin Approval (Pending)
                  </option>
                  <option value="draft">Save as Draft</option>
                </select>
              ) : (
                <select
                  value={formData.status}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      status: e.target.value as EditableStatus,
                    })
                  }
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                >
                  {job.status === "active" || job.status === "closed" ? (
                    <>
                      <option value="active">Active (Approved)</option>
                      <option value="draft">Draft</option>
                      <option value="closed">Closed</option>
                    </>
                  ) : (
                    <>
                      <option value="pending">
                        Submit for Admin Approval
                      </option>
                      <option value="draft">Draft</option>
                    </>
                  )}
                </select>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="rounded-xl px-8 font-bold"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" /> Updating...
                </>
              ) : requiresAdminApproval ? (
                "Save & Resubmit"
              ) : (
                "Save Changes"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
