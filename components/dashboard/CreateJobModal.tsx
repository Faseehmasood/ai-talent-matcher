"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { createJobAction } from "@/src/actions/job.actions"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  PlusCircle,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react"

const INITIAL_FORM = {
  title: "",
  company: "",
  location: "",
  jobType: "full-time" as
    | "full-time"
    | "part-time"
    | "contract"
    | "remote"
    | "hybrid",
  experienceLevel: "mid" as "entry" | "mid" | "senior" | "lead",
  minSalary: "",
  maxSalary: "",
  description: "",
  skills: "",
}

export function CreateJobModal() {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [submittedSuccess, setSubmittedSuccess] = useState(false)
  const [formData, setFormData] = useState(INITIAL_FORM)

  const router = useRouter()

  const resetModal = () => {
    setFormData(INITIAL_FORM)
    setErrorMessage(null)
    setSubmittedSuccess(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setErrorMessage(null)

    const finalData = {
      title: formData.title,
      company: formData.company,
      location: formData.location,
      jobType: formData.jobType,
      experienceLevel: formData.experienceLevel,
      description: formData.description,
      salary: {
        min: Number(formData.minSalary),
        max: Number(formData.maxSalary),
        currency: "PKR",
      },
      skills: formData.skills
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    }

    try {
      const response = await createJobAction(finalData)
      if (response.success) {
        setSubmittedSuccess(true)
        setFormData(INITIAL_FORM)
        router.refresh()
      } else {
        setErrorMessage(
          response.message || "Failed to post job. Please check all fields."
        )
      }
    } catch {
      setErrorMessage("Unexpected error while submitting job listing.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        setOpen(val)
        if (!val) resetModal()
      }}
    >
      <DialogTrigger asChild>
        <Button className="gap-2 rounded-xl font-bold">
          <PlusCircle className="w-4 h-4" /> Create Job
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-[600px] rounded-3xl max-h-[90vh] overflow-y-auto">
        {submittedSuccess ? (
          <div className="py-6 space-y-5 text-center">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <DialogTitle className="text-2xl font-black tracking-tight">
                Job Submitted for Review
              </DialogTitle>
              <DialogDescription className="text-sm font-medium text-foreground/80 max-w-md mx-auto">
                Job submitted! It is now Pending Admin Approval and will go live
                once approved.
              </DialogDescription>
            </div>
            <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSubmittedSuccess(false)}
                className="rounded-xl font-bold"
              >
                Post Another Job
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setOpen(false)
                  resetModal()
                }}
                className="rounded-xl px-8 font-bold"
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold">
                Post a New Job
              </DialogTitle>
              <DialogDescription>
                Fill in the details below. New listings are reviewed by an
                Administrator before going live.
              </DialogDescription>
            </DialogHeader>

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
                    placeholder="e.g. Senior Full-Stack Engineer"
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
                    placeholder="e.g. Systems Limited"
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
                    placeholder="e.g. Lahore / Remote"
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
                    className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus:ring-2 focus:ring-primary outline-none"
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
                    className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus:ring-2 focus:ring-primary outline-none"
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
                  <Label>Min Salary (PKR)</Label>
                  <Input
                    required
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
                  <Label>Max Salary (PKR)</Label>
                  <Input
                    required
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
                <Label>Skills (Comma separated)</Label>
                <Input
                  required
                  placeholder="React, TypeScript, Node.js, MongoDB"
                  value={formData.skills}
                  onChange={(e) =>
                    setFormData({ ...formData, skills: e.target.value })
                  }
                  className="rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <Label>Description</Label>
                <Textarea
                  required
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  className="rounded-xl min-h-[100px]"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                type="button"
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
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />{" "}
                    Submitting...
                  </>
                ) : (
                  "Submit for Approval"
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
