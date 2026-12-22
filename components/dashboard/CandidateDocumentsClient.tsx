"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  uploadCandidateDocumentAction,
  setPrimaryDocumentAction,
  deleteCandidateDocumentAction,
} from "@/src/actions/document.actions"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  UploadCloud,
  FileText,
  Download,
  Trash2,
  Star,
  Loader2,
  CheckCircle2,
  AlertCircle,
  FileCheck,
} from "lucide-react"

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 KB"
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export function CandidateDocumentsClient({
  initialDocuments,
}: {
  initialDocuments: any[]
}) {
  const router = useRouter()
  const [documents, setDocuments] = useState<any[]>(initialDocuments || [])
  const [title, setTitle] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [isPrimary, setIsPrimary] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)

    if (!file) {
      setErrorMsg("Please select a PDF or DOCX resume file to upload.")
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg("File size must not exceed 5MB.")
      return
    }

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append("file", file)
      if (title.trim()) {
        formData.append("title", title.trim())
      }
      formData.append("isPrimary", isPrimary ? "true" : "false")

      const res = await uploadCandidateDocumentAction(formData)
      if (res.success && res.document) {
        setSuccessMsg(res.message || "Resume uploaded successfully!")
        setFile(null)
        setTitle("")
        setDocuments((prev) => {
          const next = res.document.isPrimary
            ? prev.map((d) => ({ ...d, isPrimary: false }))
            : prev
          return [res.document, ...next]
        })
        router.refresh()
      } else {
        setErrorMsg(res.message || "File upload failed. Please try again.")
      }
    } catch {
      setErrorMsg("File upload failed. Please try again.")
    } finally {
      setUploading(false)
    }
  }

  const handleSetPrimary = async (docId: string) => {
    setBusyId(docId)
    setErrorMsg(null)
    const res = await setPrimaryDocumentAction(docId)
    if (res.success) {
      setDocuments((prev) =>
        prev.map((d) => ({ ...d, isPrimary: String(d._id) === docId }))
      )
      router.refresh()
    } else {
      setErrorMsg(res.message || "Failed to update primary resume.")
    }
    setBusyId(null)
  }

  const handleDelete = async (docId: string) => {
    setBusyId(docId)
    setErrorMsg(null)
    const res = await deleteCandidateDocumentAction(docId)
    if (res.success) {
      setDocuments((prev) => prev.filter((d) => String(d._id) !== docId))
      router.refresh()
    } else {
      setErrorMsg(res.message || "Failed to delete document.")
    }
    setBusyId(null)
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-foreground">
          Resume &amp; Documents Vault
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Upload and manage your PDF or DOCX resumes (max 5MB) for 1-click job applications and AI matching.
        </p>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {successMsg}
        </div>
      )}

      {/* Upload Form Card */}
      <Card className="rounded-3xl border-border bg-card shadow-sm overflow-hidden">
        <CardHeader className="border-b border-border/50 bg-muted/20">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <UploadCloud className="w-5 h-5 text-primary" />
            Upload New Resume Document
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <form onSubmit={handleUpload} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Document Title (Optional)
                </Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Full-Stack Engineer Resume 2026"
                  className="h-11 rounded-xl border-border/60"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Resume File (PDF or DOCX, Max 5MB)
                </Label>
                <div className="relative border-2 border-dashed border-border rounded-xl h-11 px-3 flex items-center justify-between bg-muted/20 hover:bg-muted/40 transition-colors">
                  <input
                    type="file"
                    accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  <span className="text-xs font-semibold truncate text-foreground flex items-center gap-2">
                    {file ? (
                      <>
                        <FileCheck className="w-4 h-4 text-primary shrink-0" />
                        {file.name} ({formatBytes(file.size)})
                      </>
                    ) : (
                      "Click to choose PDF or DOCX file..."
                    )}
                  </span>
                  <Badge variant="outline" className="text-[10px] shrink-0">
                    Browse
                  </Badge>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPrimary}
                  onChange={(e) => setIsPrimary(e.target.checked)}
                  className="rounded border-border text-primary focus:ring-primary"
                />
                Set as my Primary Resume for quick job applications
              </label>

              <Button
                type="submit"
                disabled={uploading}
                className="rounded-xl font-bold px-6 h-11 gap-2 shadow-lg shadow-primary/20"
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Uploading to Vault...
                  </>
                ) : (
                  <>
                    <UploadCloud className="w-4 h-4" /> Upload Document
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Saved Documents Grid */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold tracking-tight">
          Saved Documents ({documents.length})
        </h2>

        {documents.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {documents.map((doc) => {
              const docId = String(doc._id)
              const isBusy = busyId === docId

              return (
                <Card
                  key={docId}
                  className={`rounded-3xl border bg-card shadow-sm transition-all ${
                    doc.isPrimary ? "border-primary/50 ring-1 ring-primary/15" : "border-border"
                  }`}
                >
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-sm text-foreground truncate">
                            {doc.title || doc.fileName}
                          </h3>
                          <p className="text-xs text-muted-foreground truncate">
                            {doc.fileName}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[10px] text-muted-foreground font-semibold">
                            <Badge
                              variant="secondary"
                              className="text-[9px] font-black uppercase px-2 py-0"
                            >
                              {doc.fileType || "PDF"}
                            </Badge>
                            <span>{formatBytes(doc.fileSize)}</span>
                            <span>•</span>
                            <span>
                              {doc.createdAt
                                ? new Date(doc.createdAt).toLocaleDateString()
                                : "Saved"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {doc.isPrimary && (
                        <Badge className="rounded-xl bg-emerald-100 text-emerald-800 border-0 text-[10px] font-black uppercase gap-1 shrink-0">
                          <Star className="w-3 h-3 fill-emerald-700" /> Primary
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border/50">
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="rounded-xl text-xs font-bold gap-1.5"
                      >
                        <a href={`/api/download?docId=${encodeURIComponent(docId)}`}>
                          <Download className="w-3.5 h-3.5" /> Download
                        </a>
                      </Button>

                      <div className="flex items-center gap-2">
                        {!doc.isPrimary && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => handleSetPrimary(docId)}
                            className="rounded-xl text-xs font-bold text-primary hover:bg-primary/10"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              "Set Primary"
                            )}
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={isBusy}
                          onClick={() => handleDelete(docId)}
                          className="h-8 w-8 rounded-xl text-destructive hover:bg-destructive/10"
                          title="Delete document"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        ) : (
          <Card className="rounded-3xl border-dashed border-border bg-muted/15">
            <CardContent className="py-16 text-center space-y-2">
              <FileText className="w-10 h-10 text-muted-foreground/30 mx-auto" />
              <p className="text-sm font-semibold text-muted-foreground">
                No resume documents uploaded yet. Upload your PDF or DOCX resume above!
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
