import { getMyJobsAction } from "@/src/actions/job.actions";
import { CreateJobModal } from "@/components/dashboard/CreateJobModal";
import { JobRowActions } from "@/components/dashboard/JobRowActions";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { redirect } from "next/navigation";

export const revalidate = 0;

export default async function HRJobsPage() {
  const response = await getMyJobsAction();

  if (!response.success) {
    if (
      response.code === "UNAUTHORIZED" ||
      response.code === "TOKEN_EXPIRED" ||
      response.code === "ACCOUNT_SUSPENDED" ||
      response.code === "FORBIDDEN"
    ) {
      redirect("/hr/login");
    }
    throw new Error("Failed to load jobs");
  }

  const jobs = response.jobs || [];

  const statusMeta = (status: string) => {
    switch (status) {
      case "pending":
        return {
          className:
            "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
          label: "Pending Approval",
        };
      case "active":
        return {
          className:
            "bg-green-100 text-green-700 dark:bg-green-950/60 dark:text-green-300",
          label: "Approved (Live)",
        };
      case "rejected":
        return {
          className:
            "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300",
          label: "Rejected",
        };
      case "draft":
        return {
          className:
            "bg-yellow-100 text-yellow-700 dark:bg-yellow-950/60 dark:text-yellow-300",
          label: "Draft",
        };
      case "closed":
        return {
          className:
            "bg-gray-100 text-gray-700 dark:bg-slate-800 dark:text-slate-300",
          label: "Closed",
        };
      default:
        return {
          className: "bg-gray-100 text-gray-700",
          label: status,
        };
    }
  };

  const jobTypeColor = (type: string) => {
    switch (type) {
      case "full-time":
        return "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300";
      case "part-time":
        return "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300";
      case "contract":
        return "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300";
      case "remote":
        return "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300";
      case "hybrid":
        return "bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300";
      default:
        return "bg-gray-100 text-gray-700 dark:bg-slate-800 dark:text-slate-300";
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight">Manage Jobs</h1>
          <p className="text-muted-foreground text-sm">
            Control and monitor all your job postings and approval statuses.
          </p>
        </div>
        <CreateJobModal />
      </div>

      {/* Table Section */}
      <Card className="rounded-3xl border-border overflow-hidden shadow-sm bg-card">
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/10">
              <TableRow>
                <TableHead className="font-bold px-6">Job Title</TableHead>
                <TableHead className="font-bold">Location</TableHead>
                <TableHead className="font-bold">Type</TableHead>
                <TableHead className="font-bold">Status</TableHead>
                <TableHead className="text-right px-8 font-bold">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jobs.length > 0 ? (
                jobs.map((job: any) => {
                  const status = statusMeta(job.status);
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
                              <span className="text-[9px] px-2 py-0.5 rounded-md bg-primary/10 text-primary font-black uppercase">
                                {job.experienceLevel}
                              </span>
                            )}
                          </div>
                          {job.status === "rejected" && job.rejectionReason && (
                            <span className="text-xs font-medium text-red-600 dark:text-red-400">
                              Rejection reason: {job.rejectionReason}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {job.location}
                      </TableCell>
                      <TableCell>
                        <span
                          className={`text-[10px] px-2.5 py-0.5 rounded-full font-black uppercase border-0 ${jobTypeColor(
                            job.jobType
                          )}`}
                        >
                          {job.jobType}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span
                          className={`text-[10px] px-2.5 py-0.5 rounded-full font-black uppercase border-0 ${status.className}`}
                        >
                          {status.label}
                        </span>
                      </TableCell>
                      <TableCell className="text-right px-6">
                        <JobRowActions job={job} />
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="text-center py-24 text-muted-foreground"
                  >
                    No jobs posted yet. Click &ldquo;Create Job&rdquo; to get
                    started.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
