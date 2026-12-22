"use client"

import { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import {
  createTemplateAction,
  updateTemplateAction,
  deleteTemplateAction,
  sendTemplateEmailAction,
} from "@/src/actions/template.actions"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  FileEdit,
  Mail,
  Plus,
  Send,
  Pencil,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Eye,
} from "lucide-react"

interface TemplateItem {
  _id: string
  templateType: "OfferLetter" | "Email"
  templateName: string
  subject: string
  body: string
  createdAt?: string
  updatedAt?: string
}

interface TemplateManagerClientProps {
  templateType: "OfferLetter" | "Email"
  initialTemplates: TemplateItem[]
  applications: any[]
}

const PLACEHOLDER_TOKENS = [
  { token: "{{candidateName}}", label: "Candidate Name" },
  { token: "{{position}}", label: "Position / Role" },
  { token: "{{company}}", label: "Company" },
  { token: "{{salary}}", label: "Salary / Package" },
  { token: "{{date}}", label: "Date" },
  { token: "{{hrName}}", label: "HR Name" },
]

function clientInterpolate(
  raw: string,
  vars: Record<string, string>
): string {
  if (!raw) return ""
  return raw.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (full, key: string) => {
    return Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : full
  })
}

export function TemplateManagerClient({
  templateType,
  initialTemplates,
  applications,
}: TemplateManagerClientProps) {
  const router = useRouter()
  const isOffer = templateType === "OfferLetter"

  const [templates, setTemplates] = useState<TemplateItem[]>(
    initialTemplates || []
  )
  const [banner, setBanner] = useState<{
    type: "success" | "error"
    text: string
  } | null>(null)

  // Editor modal state
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<TemplateItem | null>(
    null
  )
  const [templateName, setTemplateName] = useState("")
  const [subject, setSubject] = useState("")
  const [body, setBody] = useState("")
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  // Send modal state
  const [sendOpen, setSendOpen] = useState(false)
  const [activeSendTemplate, setActiveSendTemplate] =
    useState<TemplateItem | null>(null)
  const [selectedApplicationId, setSelectedApplicationId] = useState("")
  const [varPosition, setVarPosition] = useState("")
  const [varCompany, setVarCompany] = useState("")
  const [varSalary, setVarSalary] = useState("")
  const [varDate, setVarDate] = useState(
    new Date().toISOString().slice(0, 10)
  )
  const [sending, setSending] = useState(false)

  const validApplications = useMemo(
    () =>
      (applications || []).filter(
        (app) => app?.candidate?._id && app?.candidate?.email
      ),
    [applications]
  )

  const openCreateModal = () => {
    setEditingTemplate(null)
    setTemplateName(
      isOffer
        ? "Standard Full-Time Offer Letter"
        : "Interview Follow-Up & Next Steps"
    )
    setSubject(
      isOffer
        ? "Official Offer of Employment: {{position}} at {{company}}"
        : "Update Regarding Your {{position}} Application at {{company}}"
    )
    setBody(
      isOffer
        ? "Dear {{candidateName}},\n\nWe are delighted to offer you the position of {{position}} at {{company}}.\n\nCompensation Package: {{salary}}\nProposed Start Date: {{date}}\n\nPlease review this offer and confirm your acceptance via your TalentaSync Candidate Portal.\n\nWarm regards,\n{{hrName}}\nTalent Acquisition Team"
        : "Hello {{candidateName}},\n\nThank you for applying for the {{position}} role at {{company}}.\n\nWe were impressed with your background and would like to share the next steps in our recruitment process scheduled around {{date}}.\n\nBest regards,\n{{hrName}}"
    )
    setEditorOpen(true)
  }

  const openEditModal = (tpl: TemplateItem) => {
    setEditingTemplate(tpl)
    setTemplateName(tpl.templateName)
    setSubject(tpl.subject)
    setBody(tpl.body)
    setEditorOpen(true)
  }

  const insertTokenIntoBody = (token: string) => {
    setBody((prev) => (prev ? `${prev}${prev.endsWith(" ") ? "" : " "}${token}` : token))
  }

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setBanner(null)

    if (editingTemplate) {
      const res = await updateTemplateAction(editingTemplate._id, {
        templateType,
        templateName: templateName.trim(),
        subject: subject.trim(),
        body: body.trim(),
      })
      setSaving(false)
      if (res.success && res.template) {
        setTemplates((prev) =>
          prev.map((t) => (t._id === editingTemplate._id ? res.template : t))
        )
        setEditorOpen(false)
        setBanner({
          type: "success",
          text: res.message || "Template updated successfully.",
        })
        router.refresh()
      } else {
        setBanner({
          type: "error",
          text: res.message || "Failed to update template.",
        })
      }
    } else {
      const res = await createTemplateAction({
        templateType,
        templateName: templateName.trim(),
        subject: subject.trim(),
        body: body.trim(),
      })
      setSaving(false)
      if (res.success && res.template) {
        setTemplates((prev) => [res.template, ...prev])
        setEditorOpen(false)
        setBanner({
          type: "success",
          text: res.message || "Template created successfully.",
        })
        router.refresh()
      } else {
        setBanner({
          type: "error",
          text: res.message || "Failed to create template.",
        })
      }
    }
  }

  const handleDeleteTemplate = async (templateId: string) => {
    setDeletingId(templateId)
    setBanner(null)
    const res = await deleteTemplateAction(templateId)
    setDeletingId(null)
    if (res.success) {
      setTemplates((prev) => prev.filter((t) => t._id !== templateId))
      setBanner({
        type: "success",
        text: res.message || "Template deleted.",
      })
      router.refresh()
    } else {
      setBanner({
        type: "error",
        text: res.message || "Failed to delete template.",
      })
    }
  }

  const applyApplicationDefaults = (app: any) => {
    if (!app) return
    setVarPosition(app.job?.title || "Software Engineer")
    setVarCompany(app.job?.company || "TalentaSync Partner")
    if (app.job?.salary?.min && app.job?.salary?.max) {
      setVarSalary(
        `${app.job.salary.currency || "USD"} ${Number(
          app.job.salary.min
        ).toLocaleString()} - ${Number(app.job.salary.max).toLocaleString()}`
      )
    } else {
      setVarSalary("USD 95,000 - 125,000")
    }
  }

  const openSendModal = (tpl: TemplateItem) => {
    setActiveSendTemplate(tpl)
    const firstApp = validApplications[0] || null
    if (firstApp) {
      setSelectedApplicationId(String(firstApp._id))
      applyApplicationDefaults(firstApp)
    } else {
      setSelectedApplicationId("")
      setVarPosition("Senior Full-Stack Engineer")
      setVarCompany("TalentaSync Partner")
      setVarSalary("USD 110,000 / year")
    }
    setVarDate(new Date().toISOString().slice(0, 10))
    setSendOpen(true)
  }

  const handleApplicantChange = (appId: string) => {
    setSelectedApplicationId(appId)
    const found = validApplications.find((a) => String(a._id) === appId)
    if (found) {
      applyApplicationDefaults(found)
    }
  }

  const selectedApplication = useMemo(
    () =>
      validApplications.find(
        (a) => String(a._id) === selectedApplicationId
      ) || null,
    [validApplications, selectedApplicationId]
  )

  const liveSendVariables = useMemo(
    () => ({
      candidateName: selectedApplication?.candidate?.name || "Candidate",
      position: varPosition || "Open Position",
      jobTitle: varPosition || "Open Position",
      company: varCompany || "TalentaSync Partner",
      salary: varSalary || "Competitive",
      date: varDate || new Date().toLocaleDateString(),
      hrName: "HR Recruitment Team",
    }),
    [selectedApplication, varPosition, varCompany, varSalary, varDate]
  )

  const handleDispatchTemplate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeSendTemplate || !selectedApplication?.candidate?._id) return

    setSending(true)
    setBanner(null)
    const res = await sendTemplateEmailAction({
      templateId: activeSendTemplate._id,
      candidateId: String(selectedApplication.candidate._id),
      applicationId: String(selectedApplication._id),
      variables: {
        position: varPosition.trim(),
        jobTitle: varPosition.trim(),
        company: varCompany.trim(),
        salary: varSalary.trim(),
        date: varDate.trim(),
      },
    })
    setSending(false)

    if (res.success) {
      setSendOpen(false)
      setBanner({
        type: "success",
        text:
          res.message ||
          (isOffer
            ? "Offer Letter dispatched and application marked as OFFERED!"
            : "Email sent to candidate successfully!"),
      })
      router.refresh()
    } else {
      setBanner({
        type: "error",
        text: res.message || "Failed to send email.",
      })
    }
  }

  const samplePreviewVars = {
    candidateName: "Ali Hassan",
    position: "Senior Next.js Engineer",
    jobTitle: "Senior Next.js Engineer",
    company: "Vercel Cloud Labs",
    salary: "USD 120,000 - 145,000",
    date: new Date().toLocaleDateString(),
    hrName: "Elena Rostova",
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                isOffer
                  ? "bg-purple-100 text-purple-700"
                  : "bg-blue-100 text-blue-700"
              }`}
            >
              {isOffer ? (
                <FileEdit className="w-5 h-5" />
              ) : (
                <Mail className="w-5 h-5" />
              )}
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                {isOffer
                  ? "Offer Letter Templates"
                  : "Candidate Email Templates"}
              </h1>
              <p className="text-sm text-muted-foreground">
                {isOffer
                  ? "Create standardized offer letters with dynamic placeholders and dispatch directly to shortlisted candidates."
                  : "Manage reusable recruitment email templates with dynamic candidate & role interpolation."}
              </p>
            </div>
          </div>
        </div>

        <Button
          onClick={openCreateModal}
          className="rounded-2xl h-11 px-5 font-bold gap-2 shadow-sm"
        >
          <Plus className="w-4 h-4" />
          New {isOffer ? "Offer Template" : "Email Template"}
        </Button>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm font-medium flex items-center justify-between gap-3 ${
            banner.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs font-bold opacity-70 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Templates Grid */}
      {templates.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {templates.map((tpl) => (
            <Card
              key={tpl._id}
              className="rounded-3xl border-border shadow-sm bg-card flex flex-col justify-between"
            >
              <CardHeader className="pb-3 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <Badge
                      className={`rounded-lg text-[10px] font-bold uppercase border-0 ${
                        isOffer
                          ? "bg-purple-100 text-purple-800"
                          : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {isOffer ? "Offer Letter" : "Email Draft"}
                    </Badge>
                    <CardTitle className="text-lg font-bold leading-snug">
                      {tpl.templateName}
                    </CardTitle>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditModal(tpl)}
                      className="rounded-xl h-8 px-2.5 text-xs font-semibold gap-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={deletingId === tpl._id}
                      onClick={() => handleDeleteTemplate(tpl._id)}
                      className="rounded-xl h-8 px-2.5 text-xs font-semibold text-rose-600 border-rose-200 hover:bg-rose-50"
                    >
                      {deletingId === tpl._id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </Button>
                  </div>
                </div>

                <div className="rounded-xl bg-muted/40 px-3 py-2 text-xs">
                  <span className="font-bold text-muted-foreground mr-1.5">
                    Subject:
                  </span>
                  <span className="font-semibold text-foreground">
                    {tpl.subject}
                  </span>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <pre className="whitespace-pre-wrap font-sans text-xs text-muted-foreground bg-muted/20 border border-border/60 rounded-2xl p-3.5 max-h-48 overflow-y-auto leading-relaxed">
                  {tpl.body}
                </pre>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-muted-foreground">
                    {tpl.updatedAt
                      ? `Updated ${new Date(tpl.updatedAt).toLocaleDateString()}`
                      : "Ready to dispatch"}
                  </span>

                  <Button
                    type="button"
                    size="sm"
                    onClick={() => openSendModal(tpl)}
                    className="rounded-xl h-9 px-4 font-bold text-xs gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {isOffer ? "Send Offer to Candidate" : "Send to Candidate"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="rounded-3xl border-dashed border-2 border-border bg-card/50">
          <CardContent className="py-16 flex flex-col items-center justify-center text-center space-y-4">
            <div
              className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
                isOffer
                  ? "bg-purple-100 text-purple-700"
                  : "bg-blue-100 text-blue-700"
              }`}
            >
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="space-y-1 max-w-md">
              <h3 className="text-lg font-bold">
                No {isOffer ? "Offer Letter" : "Email"} Templates Yet
              </h3>
              <p className="text-sm text-muted-foreground">
                Create a reusable template with dynamic placeholders like{" "}
                <code className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded">
                  {"{{candidateName}}"}
                </code>{" "}
                and{" "}
                <code className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded">
                  {"{{position}}"}
                </code>{" "}
                to streamline candidate communication.
              </p>
            </div>
            <Button
              onClick={openCreateModal}
              className="rounded-2xl font-bold gap-2"
            >
              <Plus className="w-4 h-4" />
              Create First Template
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Create / Edit Template Modal */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="sm:max-w-2xl rounded-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">
              {editingTemplate
                ? `Edit ${isOffer ? "Offer" : "Email"} Template`
                : `Create ${isOffer ? "Offer Letter" : "Email"} Template`}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveTemplate} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase text-muted-foreground">
                Template Name
              </label>
              <Input
                required
                minLength={2}
                maxLength={120}
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="e.g., Senior Engineering Offer Letter"
                className="rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase text-muted-foreground">
                Email Subject Line
              </label>
              <Input
                required
                minLength={3}
                maxLength={200}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Offer of Employment: {{position}} at {{company}}"
                className="rounded-xl"
              />
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase text-muted-foreground">
                  Template Body &amp; Placeholders
                </label>
                <span className="text-[11px] text-muted-foreground">
                  Click a token to insert into body
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {PLACEHOLDER_TOKENS.map((item) => (
                  <button
                    key={item.token}
                    type="button"
                    onClick={() => insertTokenIntoBody(item.token)}
                    className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                    title={item.label}
                  >
                    + {item.token}
                  </button>
                ))}
              </div>

              <Textarea
                required
                minLength={10}
                maxLength={8000}
                rows={8}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write your template body using {{candidateName}}, {{position}}, {{salary}}..."
                className="rounded-2xl font-sans text-sm"
              />
            </div>

            {/* Live Sample Preview */}
            <div className="rounded-2xl border border-border bg-muted/25 p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                <Eye className="w-3.5 h-3.5" />
                Live Sample Preview (Ali Hassan)
              </div>
              <p className="text-xs font-bold text-foreground">
                Subject: {clientInterpolate(subject, samplePreviewVars)}
              </p>
              <pre className="whitespace-pre-wrap font-sans text-xs text-muted-foreground leading-relaxed max-h-36 overflow-y-auto">
                {clientInterpolate(body, samplePreviewVars)}
              </pre>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditorOpen(false)}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="rounded-xl font-bold gap-2"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingTemplate ? "Save Changes" : "Create Template"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Send Template to Candidate Modal */}
      <Dialog open={sendOpen} onOpenChange={setSendOpen}>
        <DialogContent className="sm:max-w-2xl rounded-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">
              {isOffer
                ? "Dispatch Offer Letter to Candidate"
                : "Send Email Template to Candidate"}
            </DialogTitle>
          </DialogHeader>

          {validApplications.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm font-semibold text-foreground">
                No candidate applications available yet.
              </p>
              <p className="text-xs text-muted-foreground">
                Once candidates apply to your active job postings, you can select
                them here and dispatch personalized templates directly.
              </p>
            </div>
          ) : (
            <form onSubmit={handleDispatchTemplate} className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase text-muted-foreground">
                  Select Applicant
                </label>
                <select
                  value={selectedApplicationId}
                  onChange={(e) => handleApplicantChange(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  {validApplications.map((app) => (
                    <option key={String(app._id)} value={String(app._id)}>
                      {app.candidate?.name} ({app.candidate?.email}) —{" "}
                      {app.job?.title || "Position"} [{app.status}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-muted-foreground">
                    Position / Title
                  </label>
                  <Input
                    value={varPosition}
                    onChange={(e) => setVarPosition(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-muted-foreground">
                    Company Name
                  </label>
                  <Input
                    value={varCompany}
                    onChange={(e) => setVarCompany(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-muted-foreground">
                    Compensation / Salary
                  </label>
                  <Input
                    value={varSalary}
                    onChange={(e) => setVarSalary(e.target.value)}
                    placeholder="e.g., USD 120,000 / year"
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-muted-foreground">
                    Effective / Start Date
                  </label>
                  <Input
                    type="date"
                    value={varDate}
                    onChange={(e) => setVarDate(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
              </div>

              {isOffer && (
                <div className="rounded-2xl bg-purple-50 border border-purple-200 px-3.5 py-2.5 text-xs text-purple-900 font-medium">
                  Sending this Offer Letter will dispatch the branded email,
                  notify the candidate in-app, and automatically update their
                  application status to <strong>OFFERED</strong>.
                </div>
              )}

              {activeSendTemplate && (
                <div className="rounded-2xl border border-border bg-muted/25 p-3.5 space-y-2">
                  <div className="text-xs font-bold text-muted-foreground flex items-center justify-between">
                    <span>
                      Interpolated Preview for{" "}
                      {selectedApplication?.candidate?.name}
                    </span>
                    <span className="font-mono text-[11px]">
                      To: {selectedApplication?.candidate?.email}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-foreground">
                    Subject:{" "}
                    {clientInterpolate(
                      activeSendTemplate.subject,
                      liveSendVariables
                    )}
                  </p>
                  <pre className="whitespace-pre-wrap font-sans text-xs text-muted-foreground leading-relaxed max-h-44 overflow-y-auto">
                    {clientInterpolate(
                      activeSendTemplate.body,
                      liveSendVariables
                    )}
                  </pre>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSendOpen(false)}
                  className="rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={sending || !selectedApplication}
                  className="rounded-xl font-bold gap-2"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  {isOffer ? "Send Offer Letter" : "Send Email"}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
