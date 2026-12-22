"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { applyForJobAction } from "@/src/actions/application.actions"
import { getMyDocumentsAction } from "@/src/actions/document.actions"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Github } from "@/components/ui/github-icon"
import {
  UploadCloud,
  Send,
  Loader2,
  FileCheck,
  MapPin,
  DollarSign,
  Briefcase,
  CheckCircle2,
  AlertCircle,
  FileText,
  GraduationCap,
} from "lucide-react"

export function JobViewAndApplyModal({
  job,
  savedDocuments,
  alreadyApplied = false,
}: {
  job: any
  savedDocuments?: any[]
  alreadyApplied?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<"view" | "apply">("view")
  const [loading, setLoading] = useState(false)
  const [appliedLocal, setAppliedLocal] = useState(false)

  const [docs, setDocs] = useState<any[]>(savedDocuments || [])
  const [loadingDocs, setLoadingDocs] = useState(false)
  const [fetchedDocsLazily, setFetchedDocsLazily] = useState(
    savedDocuments !== undefined
  )

  const [resumeMode, setResumeMode] = useState<"saved" | "upload">(
    savedDocuments && savedDocuments.length > 0 ? "saved" : "upload"
  )
  const [selectedDocId, setSelectedDocId] = useState<string>(() => {
    if (savedDocuments && savedDocuments.length > 0) {
      const primary = savedDocuments.find((d) => d.isPrimary)
      return String((primary || savedDocuments[0])._id)
    }
    return ""
  })

  const [file, setFile] = useState<File | null>(null)
  const [coverLetter, setCoverLetter] = useState("")
  const [githubUrl, setGithubUrl] = useState("")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const router = useRouter()
  const isApplied = Boolean(alreadyApplied || appliedLocal)

  useEffect(() => {
    if (savedDocuments !== undefined) {
      setDocs(savedDocuments)
      setFetchedDocsLazily(true)
      if (savedDocuments.length > 0) {
        const primary = savedDocuments.find((d) => d.isPrimary)
        setSelectedDocId(String((primary || savedDocuments[0])._id))
        setResumeMode("saved")
      }
    }
  }, [savedDocuments])

  const handleEnterApplyStep = async () => {
    if (isApplied) return
    setErrorMessage(null)
    setSuccessMessage(null)
    setStep("apply")

    if (savedDocuments === undefined && !fetchedDocsLazily) {
      setLoadingDocs(true)
      try {
        const res = await getMyDocumentsAction()
        if (res.success && Array.isArray(res.documents)) {
          setDocs(res.documents)
          if (res.documents.length > 0) {
            const primary = res.documents.find((d: any) => d.isPrimary)
            setSelectedDocId(String((primary || res.documents[0])._id))
            setResumeMode("saved")
          } else {
            setResumeMode("upload")
          }
        }
      } catch {
        // Fallback cleanly to file upload
      } finally {
        setFetchedDocsLazily(true)
        setLoadingDocs(false)
      }
    }
  }

  const handleFileSelect = (selected: File | null) => {
    setErrorMessage(null)
    if (!selected) {
      setFile(null)
      return
    }
    const lowerName = selected.name.toLowerCase()
    const validExt = lowerName.endsWith(".pdf") || lowerName.endsWith(".docx")
    if (!validExt) {
      setErrorMessage("Only PDF and DOCX files are allowed.")
      setFile(null)
      return
    }
    if (selected.size > 5 * 1024 * 1024) {
      setErrorMessage("File size must not exceed 5MB.")
      setFile(null)
      return
    }
    setFile(selected)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    if (resumeMode === "saved" && docs.length > 0) {
      if (!selectedDocId) {
        setErrorMessage("Please select a saved resume from your vault.")
        return
      }
    } else {
      if (!file) {
        setErrorMessage("Please choose a PDF or DOCX resume file to upload.")
        return
      }
    }

    setLoading(true)
    try {
      const formData = new FormData()
      formData.append("jobId", String(job._id))
      formData.append("coverLetter", coverLetter)
      if (githubUrl.trim()) {
        formData.append("githubUrl", githubUrl.trim())
      }

      if (resumeMode === "saved" && docs.length > 0 && selectedDocId) {
        formData.append("savedDocumentId", selectedDocId)
      } else if (file) {
        formData.append("resume", file)
      }

      const response = await applyForJobAction(formData)

      if (response.success) {
        setAppliedLocal(true)
        setSuccessMessage(
          `Application submitted to ${job.company}! AI evaluation is now queued.`
        )
        setStep("view")
        setFile(null)
        setCoverLetter("")
        setGithubUrl("")
        router.refresh()
      } else {
        setErrorMessage(
          response.message ||
            "Failed to submit application. You might have already applied."
        )
      }
    } catch {
      setErrorMessage("An unexpected error occurred. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  const currency = job.salary?.currency || "PKR"
  const salaryDisplay =
    job.salary?.min || job.salary?.max
      ? `${(job.salary?.min ?? 0).toLocaleString()} - ${(
          job.salary?.max ?? 0
        ).toLocaleString()} ${currency}`
      : "Competitive"

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        setOpen(val)
        if (!val) {
          setStep("view")
          setFile(null)
          setCoverLetter("")
          setGithubUrl("")
          setErrorMessage(null)
          setSuccessMessage(null)
        }
      }}
    >
      <DialogTrigger asChild>
        {isApplied ? (
          <Button
            variant="outline"
            className="w-full rounded-2xl h-11 gap-2 font-bold border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15"
          >
            <CheckCircle2 className="w-4 h-4" />
            Already Applied &bull; View Role
          </Button>
        ) : (
          <Button className="w-full rounded-2xl h-11 group/btn gap-2 shadow-lg shadow-primary/20 transition-all font-bold">
            View &amp; Apply
            <Send className="w-4 h-4 transition-transform group-hover/btn:translate-x-1" />
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="sm:max-w-[600px] rounded-[2rem] border-border shadow-2xl p-0 overflow-hidden max-h-[90vh] overflow-y-auto">
        {step === "view" ? (
          <div className="flex flex-col h-full">
            <div className="bg-primary/5 p-5 sm:p-8 border-b border-border/50">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                {job.jobType && (
                  <Badge
                    variant="outline"
                    className="rounded-lg border-primary/25 text-primary uppercase text-[10px] font-black px-2.5"
                  >
                    {job.jobType}
                  </Badge>
                )}
                {job.experienceLevel && (
                  <Badge
                    variant="outline"
                    className="rounded-lg border-border bg-background text-foreground uppercase text-[10px] font-bold px-2.5 flex items-center gap-1"
                  >
                    <GraduationCap className="w-3 h-3 text-primary" />
                    {job.experienceLevel} level
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-3 sm:gap-4">
                <div className="w-12 h-12 sm:w-14 sm:h-14 bg-background rounded-2xl flex items-center justify-center font-black text-primary text-xl sm:text-2xl border border-border shadow-sm shrink-0">
                  {job.company?.substring(0, 1)?.toUpperCase() || "T"}
                </div>
                <div>
                  <DialogTitle className="text-xl sm:text-2xl font-black tracking-tight text-left">
                    {job.title}
                  </DialogTitle>
                  <p className="text-muted-foreground font-semibold flex items-center gap-1.5 text-xs sm:text-sm mt-0.5">
                    <Briefcase className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-primary" />{" "}
                    {job.company}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-8 space-y-5 sm:space-y-6">
              {successMessage && (
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMessage}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="bg-muted/50 p-3.5 sm:p-4 rounded-2xl space-y-1 border border-border/40">
                  <p className="text-[10px] uppercase font-black text-muted-foreground tracking-widest">
                    Location
                  </p>
                  <p className="text-sm font-bold flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-primary shrink-0" />{" "}
                    {job.location}
                  </p>
                </div>
                <div className="bg-muted/50 p-3.5 sm:p-4 rounded-2xl space-y-1 border border-border/40">
                  <p className="text-[10px] uppercase font-black text-muted-foreground tracking-widest">
                    Est. Salary
                  </p>
                  <p className="text-sm font-bold flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-primary shrink-0" />{" "}
                    {salaryDisplay}
                  </p>
                </div>
              </div>

              {Array.isArray(job.skills) && job.skills.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-bold text-xs text-primary uppercase tracking-widest">
                    Required Skills
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {job.skills.map((skill: string) => (
                      <Badge
                        key={skill}
                        variant="secondary"
                        className="rounded-xl px-3 py-1 bg-muted/60 border border-border text-xs font-semibold"
                      >
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <h4 className="font-bold text-xs text-primary uppercase tracking-widest">
                  About this role
                </h4>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed bg-muted/20 p-3.5 sm:p-4 rounded-2xl border border-border/40 whitespace-pre-line">
                  {job.description}
                </p>
              </div>

              {isApplied ? (
                <Button
                  type="button"
                  disabled
                  className="w-full h-11 sm:h-12 rounded-2xl font-black text-sm bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 opacity-100"
                >
                  Already Applied &#10003;
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={handleEnterApplyStep}
                  className="w-full h-11 sm:h-12 rounded-2xl font-black text-sm shadow-xl shadow-primary/20"
                >
                  Proceed to Apply
                </Button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col">
            <div className="bg-primary/5 p-5 sm:p-8 border-b border-border/50">
              <DialogTitle className="text-xl sm:text-2xl font-black tracking-tight">
                Submit Application
              </DialogTitle>
              <DialogDescription className="font-medium text-xs sm:text-sm">
                Applying for <span className="text-primary font-bold">{job.title}</span>{" "}
                at {job.company}
              </DialogDescription>
            </div>

            <div className="p-5 sm:p-8 space-y-5">
              {errorMessage && (
                <div className="p-3.5 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="font-semibold">{errorMessage}</span>
                </div>
              )}

              {/* Resume Source Selector */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Label className="font-black text-xs uppercase tracking-widest text-muted-foreground">
                    Resume / CV (PDF or DOCX)
                  </Label>
                  {loadingDocs && (
                    <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" /> Loading saved
                      resumes...
                    </span>
                  )}
                </div>

                {docs.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-muted/60 border border-border">
                    <button
                      type="button"
                      onClick={() => {
                        setResumeMode("saved")
                        setErrorMessage(null)
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                        resumeMode === "saved"
                          ? "bg-card text-foreground shadow-sm border border-border/60"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Use Saved Resume ({docs.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResumeMode("upload")
                        setErrorMessage(null)
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                        resumeMode === "upload"
                          ? "bg-card text-foreground shadow-sm border border-border/60"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Upload New File
                    </button>
                  </div>
                )}

                {resumeMode === "saved" && docs.length > 0 ? (
                  <div className="p-4 rounded-2xl bg-muted/30 border border-border space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                      <FileText className="w-4 h-4 text-primary" />
                      <span>Select from Documents Vault</span>
                    </div>
                    <select
                      value={selectedDocId}
                      onChange={(e) => setSelectedDocId(e.target.value)}
                      className="flex h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm font-medium focus:ring-2 focus:ring-primary outline-none"
                    >
                      {docs.map((doc: any) => (
                        <option key={doc._id} value={String(doc._id)}>
                          {doc.title} ({doc.fileType?.toUpperCase()})
                          {doc.isPrimary ? " — Primary" : ""}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-muted-foreground">
                      Manage or set your default resume anytime in{" "}
                      <Link
                        href="/candidate/documents"
                        className="text-primary font-bold hover:underline"
                      >
                        Documents Vault
                      </Link>
                      .
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="relative border-2 border-dashed border-border rounded-[2rem] p-6 sm:p-8 flex flex-col items-center justify-center bg-muted/30 hover:bg-muted/50 transition-all cursor-pointer group">
                      <input
                        type="file"
                        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        className="absolute inset-0 opacity-0 cursor-pointer z-10"
                        onChange={(e) =>
                          handleFileSelect(e.target.files?.[0] || null)
                        }
                      />
                      {file ? (
                        <div className="text-center">
                          <div className="w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-2.5 text-primary">
                            <FileCheck className="w-7 h-7" />
                          </div>
                          <p className="text-sm font-black text-foreground truncate max-w-[240px]">
                            {file.name}
                          </p>
                          <p className="text-[10px] text-muted-foreground uppercase font-bold mt-1">
                            {(file.size / 1024 / 1024).toFixed(2)} MB
                          </p>
                        </div>
                      ) : (
                        <div className="text-center group-hover:scale-105 transition-transform">
                          <UploadCloud className="w-11 h-11 text-muted-foreground group-hover:text-primary transition-colors mb-2 mx-auto" />
                          <p className="text-sm font-bold text-foreground">
                            Click to select PDF or DOCX
                          </p>
                          <p className="text-[10px] text-muted-foreground mt-1 font-medium">
                            Max file size: 5MB
                          </p>
                        </div>
                      )}
                    </div>
                    {docs.length === 0 && (
                      <p className="text-[11px] text-muted-foreground text-center">
                        Tip: Save resumes in your{" "}
                        <Link
                          href="/candidate/documents"
                          className="text-primary font-bold hover:underline"
                        >
                          Documents Vault
                        </Link>{" "}
                        for 1-click applications.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label className="font-black text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                  <Github className="w-3.5 h-3.5" /> GitHub Profile or Username
                  (Optional)
                </Label>
                <Input
                  type="text"
                  placeholder="https://github.com/username (auto-detected from resume if omitted)"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  className="rounded-2xl h-11 border-border/60 focus-visible:ring-primary/20"
                />
              </div>

              <div className="space-y-2">
                <Label className="font-black text-xs uppercase tracking-widest text-muted-foreground">
                  Message to Recruiter (Optional)
                </Label>
                <Textarea
                  placeholder="Tell the hiring team why you are a great fit..."
                  value={coverLetter}
                  onChange={(e) => setCoverLetter(e.target.value)}
                  className="rounded-2xl min-h-[100px] border-border/60 focus-visible:ring-primary/20"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep("view")}
                  className="flex-1 rounded-xl h-12 font-bold"
                >
                  Back
                </Button>
                <Button
                  type="submit"
                  disabled={loading}
                  className="flex-[2] rounded-xl h-12 font-black shadow-lg shadow-primary/20"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />{" "}
                      Submitting...
                    </>
                  ) : (
                    "Submit Application"
                  )}
                </Button>
              </div>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
