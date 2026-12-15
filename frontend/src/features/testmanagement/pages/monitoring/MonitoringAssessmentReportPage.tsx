import { assessmentCategoryApi } from "@/features/testmanagement/api/assessment_category.api";
import { monitoringConfigApi } from "@/features/testmanagement/api/monitoring-config.api";
import type { AssessmentCategoryDTO, MonitoringAssessmentSummary, MonitoringConfigResponse } from "@/features/testmanagement/types";
import type { MonitoringParticipantReport, MonitoringReportResponse, MonitoringViolationReport } from "@/features/testmanagement/types/monitoring-session";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Alert, AlertDescription } from "@/shared/components/ui/alert";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  CircleCheck,
  CircleHelp,
  Clock3,
  Download,
  FileText,
  Flag,
  Monitor,
  ShieldAlert,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

function errorMessage(error: unknown) {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (error as { response?: { data?: { message?: string }; status?: number } }).response;
    return response?.data?.message || (response?.status ? `HTTP ${response.status} — request failed.` : "The report request failed.");
  }
  return error instanceof Error ? error.message : "The report request failed.";
}

function formatDateTime(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

function formatDate(value?: string | null) {
  if (!value) return "Date not set";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date not set" : date.toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
}

function formatTime(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

function initials(fullName: string) {
  return fullName.trim().split(/\s+/).slice(-2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "?";
}

function levelClass(level?: string | null) {
  if (level === "CRITICAL" || level === "HIGH") return "rounded-md border-red-200 bg-red-50 text-red-700";
  if (level === "MEDIUM") return "rounded-md border-amber-200 bg-amber-50 text-amber-700";
  if (level === "LOW") return "rounded-md border-emerald-200 bg-emerald-50 text-emerald-700";
  return "rounded-md border-slate-200 bg-slate-100 text-slate-600";
}

function statusClass(status: string) {
  if (status === "COMPLETED") return "rounded-md border-blue-200 bg-blue-50 text-blue-700";
  if (status === "IN_PROGRESS") return "rounded-md border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "NOT_STARTED") return "rounded-md border-slate-200 bg-slate-100 text-slate-600";
  return "rounded-md border-slate-200 bg-slate-100 text-slate-600";
}

function statusLabel(status: string) {
  if (status === "COMPLETED") return "Completed";
  if (status === "IN_PROGRESS") return "In Progress";
  if (status === "NOT_STARTED") return "Not Started";
  return "Unknown";
}

function StatCard({ label, value, icon, tone, dot }: { label: string; value: number; icon?: typeof Users; tone: string; dot?: string }) {
  const Icon = icon;
  return (
    <Card className="rounded-lg">
      <CardContent className="flex min-h-[68px] items-center gap-3 p-3">
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${tone}`}>
          {dot ? <span className={`size-3.5 rounded-full ${dot}`} /> : Icon ? <Icon className="size-5" /> : null}
        </span>
        <div className="min-w-0"><p className="text-lg font-semibold leading-none">{value}</p><p className="mt-1 truncate text-[11px] text-muted-foreground">{label}</p></div>
      </CardContent>
    </Card>
  );
}

function ReportDetail({ report }: { report: MonitoringParticipantReport }) {
  const stats = report.participant.flagCounts;
  return (
    <div className="space-y-3 rounded-lg bg-slate-50/70 p-3 sm:p-4">
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)]">
        <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-1">
          <div className="flex items-center gap-3 rounded-lg border bg-white p-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600"><Clock3 className="size-5" /></span>
            <div className="min-w-0 text-xs"><p className="text-muted-foreground">Exam Duration</p><p className="mt-1 font-semibold text-foreground">{report.examDurationMinutes == null ? "Not recorded" : `${report.examDurationMinutes} minutes`}</p><p className="mt-0.5 text-muted-foreground">{formatTime(report.participant.examStartedAt) ?? "—"} – {formatTime(report.participant.examEndedAt) ?? "—"}</p></div>
          </div>
          <div className="flex items-center gap-3 rounded-lg border bg-white p-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600"><Monitor className="size-5" /></span>
            <div className="min-w-0 text-xs"><p className="text-muted-foreground">Device / Browser</p><p className="mt-1 truncate font-semibold text-foreground">{report.deviceBrowser || "Not captured"}</p></div>
          </div>
          <div className="flex items-center gap-3 rounded-lg border bg-white p-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600"><CircleHelp className="size-5" /></span>
            <div className="min-w-0 text-xs"><p className="text-muted-foreground">Location (IP)</p><p className="mt-1 truncate font-semibold text-foreground">{report.locationIp || "Not captured"}</p></div>
          </div>
        </div>

        <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-rose-100 bg-rose-50/70 sm:grid-cols-4 xl:grid-cols-7">
          <MiniMetric label="Total Violations" value={report.participant.totalViolations} tone="text-red-700" />
          <MiniMetric label="High Level" value={stats?.high ?? 0} tone="text-red-700" />
          <MiniMetric label="Medium Level" value={stats?.medium ?? 0} tone="text-amber-700" />
          <MiniMetric label="Low Level" value={stats?.low ?? 0} tone="text-emerald-700" />
          <MiniMetric label="Reviewer Violations" value={report.reviewerViolations} tone="text-rose-700" />
          <MiniMetric label="Reviewer Attentions" value={report.reviewerAttentions} tone="text-orange-700" />
          <MiniMetric label="Automated Attentions" value={report.automatedAttentions} tone="text-orange-700" />
        </div>
      </div>

      <section aria-label={`Violation details for ${report.participant.fullName}`} className="overflow-hidden rounded-lg border bg-white">
        <h3 className="flex items-center gap-2 border-b px-3 py-2 text-sm font-semibold"><FileText className="size-4 text-primary" />Violation Details</h3>
        <div className="overflow-x-auto">
          <Table className="min-w-[920px]">
            <TableHeader className="bg-muted/50 text-xs font-semibold text-muted-foreground">
              <TableRow className="hover:bg-muted/50">
                <TableHead className="w-12 px-3 py-2.5">No.</TableHead>
                <TableHead className="px-3 py-2.5">Time</TableHead>
                <TableHead className="px-3 py-2.5">Event</TableHead>
                <TableHead className="px-3 py-2.5">Incident Level</TableHead>
                <TableHead className="px-3 py-2.5">Description</TableHead>
                <TableHead className="px-3 py-2.5">Decision</TableHead>
                <TableHead className="px-3 py-2.5">Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.violations.map((violation, index) => <ViolationRow key={violation.id} violation={violation} index={index} />)}
              {report.violations.length === 0 && <TableRow><TableCell colSpan={7} className="h-20 text-center text-sm text-muted-foreground">{report.participant.totalViolations > 0 ? "No Incident Level signal has been generated yet; see Total Violations for recorded actions." : "No monitoring violations were recorded for this attempt."}</TableCell></TableRow>}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}

function MiniMetric({ label, value, tone }: { label: string; value: number; tone: string }) {
  return <div className="border-b border-r border-rose-100 px-2 py-3 text-center last:border-r-0"><p className="text-[10px] leading-tight text-muted-foreground">{label}</p><p className={`mt-1 text-sm font-semibold ${tone}`}>{value}</p></div>;
}

function ViolationRow({ violation, index }: { violation: MonitoringViolationReport; index: number }) {
  return (
    <TableRow>
      <TableCell className="px-3 py-2.5 text-xs">{index + 1}</TableCell>
      <TableCell className="whitespace-nowrap px-3 py-2.5 text-xs">{formatDateTime(violation.time)}</TableCell>
      <TableCell className="px-3 py-2.5 text-xs"><span className="inline-flex items-center gap-2"><Monitor className="size-4 text-muted-foreground" />{violation.event}</span></TableCell>
      <TableCell className="px-3 py-2.5">{violation.incidentLevel ? <Badge variant="outline" className={levelClass(violation.incidentLevel)}><span className="mr-1.5 size-2 rounded-full bg-current" />{violation.incidentLevel}</Badge> : "—"}</TableCell>
      <TableCell className="min-w-56 px-3 py-2.5 text-xs">{violation.description}</TableCell>
      <TableCell className="px-3 py-2.5">{violation.decision === "Resumed" ? <Badge variant="outline" className="rounded-md border-emerald-200 bg-emerald-50 text-emerald-700"><Flag className="mr-1 size-3" />Resumed</Badge> : <span className="text-xs text-muted-foreground">{violation.decision ?? "—"}</span>}</TableCell>
      <TableCell className="min-w-40 px-3 py-2.5 text-xs text-muted-foreground">{violation.notes || "—"}</TableCell>
    </TableRow>
  );
}

function csvCell(value: unknown) {
  const text = value == null ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

function exportReport(assessment: MonitoringAssessmentSummary | undefined, report: MonitoringReportResponse) {
  const rows: unknown[][] = [["Student", "Student ID", "Email", "Exam Started", "Exam Ended", "Incident Level", "Total Violations", "Status", "Time", "Event", "Description", "Decision", "Notes"]];
  for (const entry of report.participants) {
    if (entry.violations.length === 0) {
      rows.push([entry.participant.fullName, entry.participant.studentId, entry.participant.email, entry.participant.examStartedAt, entry.participant.examEndedAt, entry.participant.incidentLevel, entry.participant.totalViolations, statusLabel(entry.participant.status), "", "", "", "", ""]);
    } else {
      for (const violation of entry.violations) {
        rows.push([entry.participant.fullName, entry.participant.studentId, entry.participant.email, entry.participant.examStartedAt, entry.participant.examEndedAt, entry.participant.incidentLevel, entry.participant.totalViolations, statusLabel(entry.participant.status), violation.time, violation.event, violation.description, violation.decision, violation.notes]);
      }
    }
  }
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${(assessment?.title || "monitoring-report").replace(/[^a-z0-9-_]+/gi, "-")}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function MonitoringAssessmentReportPage() {
  const { assessmentId = "" } = useParams<{ assessmentId: string }>();
  const navigate = useNavigate();
  const [expandedParticipantId, setExpandedParticipantId] = useState<string | null>(null);
  const [didInitializeExpansion, setDidInitializeExpansion] = useState(false);

  const reportQuery = useQuery({
    queryKey: ["monitoring-assessment-report", assessmentId],
    queryFn: () => monitoringConfigApi.getReport(assessmentId),
    enabled: Boolean(assessmentId),
    retry: false,
  });
  const assessmentQuery = useQuery({
    queryKey: ["live-monitoring-assessments", "visible"],
    queryFn: () => monitoringConfigApi.getVisibleAssessments(),
    select: (assessments) => assessments.find((assessment) => assessment.id === assessmentId),
    enabled: Boolean(assessmentId),
    staleTime: 30_000,
    retry: false,
  });
  const categoriesQuery = useQuery({
    queryKey: ["assessment-categories", "monitoring-report"],
    queryFn: () => assessmentCategoryApi.getPage({ page: 0, size: 100 }).then((page) => page.content),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const configQuery = useQuery({
    queryKey: ["monitoring-config", assessmentId],
    queryFn: () => monitoringConfigApi.getAll({ assessmentId, page: 0, size: 1 }),
    enabled: Boolean(assessmentId),
    retry: false,
  });

  const report = reportQuery.data;
  const assessment = assessmentQuery.data;
  const categories: AssessmentCategoryDTO[] = categoriesQuery.data ?? [];
  const category = categories.find((item) => String(item.id) === assessment?.categoryId);
  const courseName = assessment?.categoryName || category?.name || "Course";
  const courseCode = category?.code;
  const config: MonitoringConfigResponse | undefined = configQuery.data?.content[0];
  const enabledRules = config?.rules.filter((rule) => rule.enabled).map((rule) => rule.anomalyType) ?? [];
  const monitoringLabel = enabledRules.some((rule) => rule === "SCREEN_EXIT" || rule === "TAB_SWITCH")
    ? "Screen Exit Monitoring"
    : enabledRules.includes("COPY_PASTE")
      ? "Copy/Paste Monitoring"
      : enabledRules.length ? "Anti-Cheat Monitoring" : "Monitoring report";

  useEffect(() => {
    if (!didInitializeExpansion && report) {
      setExpandedParticipantId(report.participants[0]?.participant.id ?? null);
      setDidInitializeExpansion(true);
    }
  }, [didInitializeExpansion, report]);

  const startTime = formatTime(assessment?.openAt);
  const endTime = formatTime(assessment?.closeAt);
  const reportError = reportQuery.error;

  return (
    <MainLayout breadcrumbs={[
      { label: "Monitoring", href: "/live-monitoring" },
      { label: "Live Monitoring", href: "/live-monitoring" },
      { label: "Report", href: `/teacher/assessments/${assessmentId}/monitoring/report` },
    ]}>
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-3 pb-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Button type="button" variant="outline" size="icon" aria-label="Back to Live Monitoring" onClick={() => navigate("/live-monitoring")}><ArrowLeft /></Button>
            <span className="hidden size-11 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 sm:flex"><FileText className="size-6" /></span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2"><h1 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">{assessment?.title ?? "Assessment Report"}</h1><Badge variant="outline" className="rounded-md border-emerald-200 bg-emerald-50 text-emerald-700"><span className="mr-1.5 size-2 rounded-full bg-emerald-600" />Completed</Badge></div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span>{courseName}{courseCode ? ` (${courseCode})` : ""}</span><span className="hidden text-slate-300 sm:inline">|</span>
                <span>{formatDate(assessment?.openAt)}{startTime ? ` ${startTime}` : ""}{endTime ? ` – ${endTime}` : ""}</span><span className="hidden text-slate-300 sm:inline">|</span>
                <span>{assessment?.durationMinutes != null ? `${assessment.durationMinutes} minutes` : "Duration not set"}</span><span className="hidden text-slate-300 sm:inline">|</span><span>{monitoringLabel}</span>
              </div>
            </div>
          </div>
          <Button type="button" variant="outline" size="sm" disabled={!report} onClick={() => report && exportReport(assessment, report)}><Download />Export Report</Button>
        </header>

        {reportError && <Alert variant="destructive"><AlertDescription className="flex flex-wrap items-center justify-between gap-3"><span>{errorMessage(reportError)}</span><Button type="button" variant="outline" onClick={() => void reportQuery.refetch()}>Retry</Button></AlertDescription></Alert>}
        {!reportError && (assessmentQuery.error || categoriesQuery.error) && <Alert><AlertDescription>Some assessment metadata could not be loaded; the report data is still available.</AlertDescription></Alert>}

        {reportQuery.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-[68px] rounded-lg" />)}</div>
        ) : report && (
          <>
            <section aria-label="Report summary" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-7">
              <StatCard label="Total Students" value={report.summary.totalStudents} icon={Users} tone="bg-blue-50 text-blue-600" />
              <StatCard label="Students with Violations" value={report.summary.studentsWithViolations} icon={ShieldAlert} tone="bg-rose-50 text-rose-600" />
              <StatCard label="Total Violations" value={report.summary.totalViolations} icon={Flag} tone="bg-red-50 text-red-700" />
              <StatCard label="High Level Violations" value={report.summary.highLevelViolations} dot="bg-red-600" tone="bg-red-50" />
              <StatCard label="Medium Level Violations" value={report.summary.mediumLevelViolations} dot="bg-amber-500" tone="bg-amber-50" />
              <StatCard label="Low Level Violations" value={report.summary.lowLevelViolations} dot="bg-emerald-600" tone="bg-emerald-50" />
              <StatCard label="Students with No Issues" value={report.summary.studentsWithNoIssues} icon={CircleCheck} tone="bg-emerald-50 text-emerald-600" />
            </section>

            <Card className="overflow-hidden rounded-xl">
              <CardContent className="overflow-x-auto p-0">
                <Table className="min-w-[1080px]">
                  <TableHeader className="bg-muted/50 text-xs font-semibold text-muted-foreground">
                    <TableRow className="hover:bg-muted/50">
                      <TableHead className="w-12 px-3 py-3 text-center">No.</TableHead>
                      <TableHead className="px-3 py-3">Student</TableHead>
                      <TableHead className="px-3 py-3">Student ID</TableHead>
                      <TableHead className="px-3 py-3">Exam Started</TableHead>
                      <TableHead className="px-3 py-3">Exam Ended</TableHead>
                      <TableHead className="px-3 py-3">Total Violations</TableHead>
                      <TableHead className="px-3 py-3">Highest Level</TableHead>
                      <TableHead className="px-3 py-3">Status</TableHead>
                      <TableHead className="px-3 py-3 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.participants.map((entry, index) => {
                      const participant = entry.participant;
                      const isExpanded = expandedParticipantId === participant.id;
                      const violationCount = participant.totalViolations;
                      const toggleExpanded = () => setExpandedParticipantId((current) => current === participant.id ? null : participant.id);
                      return (
                        <FragmentRows
                          key={participant.id}
                          entry={entry}
                          index={index}
                          isExpanded={isExpanded}
                          violationCount={violationCount}
                          onToggle={toggleExpanded}
                        />
                      );
                    })}
                    {report.participants.length === 0 && <TableRow><TableCell colSpan={9} className="h-32 text-center text-sm text-muted-foreground"><Users className="mx-auto mb-2 size-5" />No candidate report data is available.</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </MainLayout>
  );
}

function FragmentRows({ entry, index, isExpanded, violationCount, onToggle }: {
  entry: MonitoringParticipantReport;
  index: number;
  isExpanded: boolean;
  violationCount: number;
  onToggle: () => void;
}) {
  const participant = entry.participant;
  return <>
    <TableRow className="align-middle hover:bg-muted/30">
      <TableCell className="px-3 py-2.5 text-center text-xs font-medium text-muted-foreground">{index + 1}</TableCell>
      <TableCell className="px-3 py-2.5"><div className="flex min-w-[190px] items-center gap-2.5"><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[11px] font-semibold text-blue-800">{initials(participant.fullName)}</span><div className="min-w-0"><p className="truncate text-xs font-semibold text-foreground">{participant.fullName}</p><p className="truncate text-[11px] text-muted-foreground">{participant.email}</p></div></div></TableCell>
      <TableCell className="px-3 py-2.5 font-mono text-xs">{participant.studentId || "—"}</TableCell>
      <TableCell className="whitespace-nowrap px-3 py-2.5 text-xs">{formatDateTime(participant.examStartedAt)}</TableCell>
      <TableCell className="whitespace-nowrap px-3 py-2.5 text-xs">{formatDateTime(participant.examEndedAt)}</TableCell>
      <TableCell className="px-3 py-2.5">{violationCount ? <button type="button" className="text-xs font-medium text-blue-600 hover:underline" onClick={onToggle}>{violationCount} {violationCount === 1 ? "violation" : "violations"}</button> : <span className="text-xs text-muted-foreground">0 violation</span>}</TableCell>
      <TableCell className="px-3 py-2.5">{participant.incidentLevel ? <Badge variant="outline" className={levelClass(participant.incidentLevel)}><span className="mr-1.5 size-2 rounded-full bg-current" />{participant.incidentLevel}</Badge> : <span className="text-xs text-muted-foreground">—</span>}</TableCell>
      <TableCell className="px-3 py-2.5"><Badge variant="outline" className={statusClass(participant.status)}>{statusLabel(participant.status)}</Badge></TableCell>
      <TableCell className="px-3 py-2.5 text-right"><div className="flex items-center justify-end gap-1"><Button type="button" variant="outline" size="sm" className="h-8" onClick={onToggle}>View Details</Button><Button type="button" variant="ghost" size="icon-sm" aria-label={`${isExpanded ? "Collapse" : "Expand"} ${participant.fullName}`} onClick={onToggle}>{isExpanded ? <ChevronUp /> : <ChevronDown />}</Button></div></TableCell>
    </TableRow>
    {isExpanded && <TableRow className="hover:bg-transparent"><TableCell colSpan={9} className="p-2 sm:p-3"><ReportDetail report={entry} /></TableCell></TableRow>}
  </>;
}
