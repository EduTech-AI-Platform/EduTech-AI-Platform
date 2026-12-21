import React, { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, FileText } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import type {
  CourseDashboardSummaryResponse,
  UpcomingClassResponse,
} from "@/features/coursemanagement/types/course-dashboard.types";
import type { AssessmentDashboard } from "@/features/testmanagement/types/assessment-dashboard";
import type { OnlineCourseWithProgress } from "@/features/coursemanagement/types/online-course.types";

export type KpiDetailType = "classes" | "trainees" | "assessments" | "onlineCourses";

interface KpiDetailModalProps {
  openKpi: KpiDetailType | null;
  onClose: () => void;
  year: number | null;
  courseSummary?: CourseDashboardSummaryResponse;
  upcomingClasses: UpcomingClassResponse[];
  assessmentData?: AssessmentDashboard;
  onlineCourses: OnlineCourseWithProgress[];
}

interface ChartDatum {
  label: string;
  value: number;
  color: string;
}

interface TableRow {
  metric: string;
  value: string;
  note?: string;
}

function escapeCsvCell(cell: string | number): string {
  const str = String(cell);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const KpiDetailModal: React.FC<KpiDetailModalProps> = ({
  openKpi,
  onClose,
  year,
  courseSummary,
  upcomingClasses,
  assessmentData,
  onlineCourses,
}) => {
  const yearLabel = year ? `Year ${year}` : "All Years";

  const detail = useMemo<{
    title: string;
    subtitle: string;
    summaryText: string;
    chartTitle: string;
    chartData: ChartDatum[];
    rows: TableRow[];
    fileSlug: string;
  } | null>(() => {
    if (!openKpi) return null;

    if (openKpi === "classes") {
      const ongoing = courseSummary?.ongoingClasses ?? 0;
      const completed = courseSummary?.completedClasses ?? 0;
      const draft = courseSummary?.draftClasses ?? 0;
      const total = courseSummary?.totalClasses ?? ongoing + completed + draft;
      const upcoming = upcomingClasses.length;
      const fillRate = courseSummary?.avgCapacityFillRate;

      const summaryParts = [
        `There are ${ongoing} active (ongoing) classes out of ${total} total classes (${yearLabel}).`,
        `${completed} classes have been completed, ${draft} are in draft, and ${upcoming} classes are scheduled as upcoming.`,
        fillRate != null
          ? `Average class capacity fill rate is ${fillRate.toFixed(1)}%.`
          : null,
      ].filter(Boolean);

      const rows: TableRow[] = [
        { metric: "Ongoing Classes", value: String(ongoing), note: "Currently running" },
        { metric: "Upcoming Classes", value: String(upcoming), note: "Scheduled to start soon" },
        { metric: "Completed Classes", value: String(completed), note: "Finished" },
        { metric: "Draft Classes", value: String(draft), note: "Not yet published" },
        { metric: "Total Classes", value: String(total), note: yearLabel },
        {
          metric: "Avg Capacity Fill Rate",
          value: fillRate != null ? `${fillRate.toFixed(1)}%` : "N/A",
        },
        ...upcomingClasses.slice(0, 5).map((cls) => ({
          metric: `Upcoming: ${cls.code}`,
          value: cls.name,
          note: cls.expectedStartDate
            ? `Starts ${cls.expectedStartDate.slice(0, 10)}`
            : cls.technicalGroupName || undefined,
        })),
      ];

      return {
        title: "Active Classes — Summary & Breakdown",
        subtitle: `Course Management · ${yearLabel}`,
        summaryText: summaryParts.join(" "),
        chartTitle: "Classes by Status",
        chartData: [
          { label: "Ongoing", value: ongoing, color: "#2563eb" },
          { label: "Upcoming", value: upcoming, color: "#10b981" },
          { label: "Completed", value: completed, color: "#64748b" },
          { label: "Draft", value: draft, color: "#f59e0b" },
        ],
        rows,
        fileSlug: "active-classes",
      };
    }

    if (openKpi === "trainees") {
      const active = courseSummary?.activeTrainees ?? 0;
      const total = courseSummary?.totalTrainees ?? 0;
      const other = Math.max(0, total - active);
      const attendance = courseSummary?.attendanceRate;
      const graduation = courseSummary?.graduationRate;
      const capacity = courseSummary?.enrollmentCapacityRate;
      const activeRatio = total > 0 ? ((active / total) * 100).toFixed(1) : "0.0";

      const summaryParts = [
        `There are currently ${active} active trainees out of ${total} total enrolled trainees (${activeRatio}% active, ${yearLabel}).`,
        attendance != null
          ? `Overall attendance rate stands at ${attendance.toFixed(1)}%.`
          : "Attendance rate data is currently unavailable.",
        graduation != null
          ? `Graduation rate is ${graduation.toFixed(1)}%.`
          : null,
      ].filter(Boolean);

      return {
        title: "Active Trainees — Summary & Breakdown",
        subtitle: `Trainee Participation · ${yearLabel}`,
        summaryText: summaryParts.join(" "),
        chartTitle: "Trainee Status Distribution",
        chartData: [
          { label: "Active", value: active, color: "#10b981" },
          { label: "Completed / Other", value: other, color: "#94a3b8" },
        ],
        rows: [
          { metric: "Active Trainees", value: String(active), note: `${activeRatio}% of total` },
          { metric: "Completed / Other", value: String(other) },
          { metric: "Total Trainees", value: String(total), note: yearLabel },
          {
            metric: "Attendance Rate",
            value: attendance != null ? `${attendance.toFixed(1)}%` : "N/A",
          },
          {
            metric: "Graduation Rate",
            value: graduation != null ? `${graduation.toFixed(1)}%` : "N/A",
          },
          {
            metric: "Enrollment Capacity Rate",
            value: capacity != null ? `${capacity.toFixed(1)}%` : "N/A",
          },
        ],
        fileSlug: "active-trainees",
      };
    }

    if (openKpi === "assessments") {
      const catalog = assessmentData?.catalog ?? [];
      const published =
        catalog.find((c) => c.status === "PUBLISHED")?.count ??
        assessmentData?.openLinks ??
        0;
      const pendingGrading = assessmentData?.scores?.pendingGrading ?? 0;
      const pendingRelease = assessmentData?.scores?.pendingRelease ?? 0;
      const inProgress = assessmentData?.inProgressAttempts ?? 0;
      const submitted = assessmentData?.submittedAttempts ?? 0;
      const passRate = assessmentData?.scores?.passRate;
      const avgScore = assessmentData?.scores?.averageScore;

      const summaryParts = [
        `There are ${published} published assessments (${yearLabel}) with ${submitted} submitted attempts and ${inProgress} attempts currently in progress.`,
        `${pendingGrading} submissions are waiting to be graded and ${pendingRelease} are pending score release.`,
        passRate != null
          ? `Current pass rate is ${passRate.toFixed(1)}%${avgScore != null ? ` with an average score of ${avgScore.toFixed(1)}` : ""}.`
          : null,
      ].filter(Boolean);

      const palette = ["#f59e0b", "#3b82f6", "#10b981", "#8b5cf6", "#64748b"];
      const chartData: ChartDatum[] =
        catalog.length > 0
          ? catalog.map((item, idx) => ({
            label: item.status,
            value: item.count,
            color: palette[idx % palette.length],
          }))
          : [
            { label: "Published", value: published, color: "#f59e0b" },
            { label: "In Progress", value: inProgress, color: "#3b82f6" },
            { label: "Pending Grading", value: pendingGrading, color: "#ef4444" },
          ];

      return {
        title: "Assessments & Grading — Summary & Breakdown",
        subtitle: `Assessment Service · ${yearLabel}`,
        summaryText: summaryParts.join(" "),
        chartTitle: catalog.length > 0 ? "Assessment Catalog by Status" : "Assessment Activity",
        chartData,
        rows: [
          ...catalog.map((c) => ({
            metric: `Catalog (${c.status})`,
            value: String(c.count),
          })),
          { metric: "Open Links", value: String(assessmentData?.openLinks ?? 0) },
          { metric: "In Progress Attempts", value: String(inProgress) },
          { metric: "Submitted Attempts", value: String(submitted) },
          { metric: "Pending Grading", value: String(pendingGrading) },
          { metric: "Pending Release", value: String(pendingRelease) },
          {
            metric: "Pass Rate",
            value: passRate != null ? `${passRate.toFixed(1)}%` : "N/A",
          },
          {
            metric: "Average Score",
            value: avgScore != null ? avgScore.toFixed(1) : "N/A",
          },
        ],
        fileSlug: "assessments-grading",
      };
    }

    // onlineCourses
    const categoryMap = new Map<string, { courses: number; enrollments: number }>();
    let totalEnrollments = 0;
    onlineCourses.forEach((course) => {
      const cat = course.category || "Uncategorized";
      const prev = categoryMap.get(cat) ?? { courses: 0, enrollments: 0 };
      const enrolled = course.enrolledCount ?? 0;
      totalEnrollments += enrolled;
      categoryMap.set(cat, {
        courses: prev.courses + 1,
        enrollments: prev.enrollments + enrolled,
      });
    });

    const categories = Array.from(categoryMap.entries()).sort(
      (a, b) => b[1].courses - a[1].courses,
    );
    const topCategory = categories[0];

    const summaryText =
      `There are ${onlineCourses.length} open online courses across ${categories.length} categories, with ${totalEnrollments} total learner enrollments.` +
      (topCategory
        ? ` The largest category is "${topCategory[0]}" with ${topCategory[1].courses} courses (${topCategory[1].enrollments} enrollments).`
        : "");

    const palette = ["#8b5cf6", "#3b82f6", "#10b981", "#f59e0b", "#ec4899", "#64748b"];
    const chartData: ChartDatum[] = categories.slice(0, 8).map(([name, info], idx) => ({
      label: name,
      value: info.courses,
      color: palette[idx % palette.length],
    }));

    const rows: TableRow[] = [
      { metric: "Total Open Courses", value: String(onlineCourses.length) },
      { metric: "Total Categories", value: String(categories.length) },
      { metric: "Total Enrollments", value: String(totalEnrollments) },
      ...categories.map(([name, info]) => ({
        metric: `Category: ${name}`,
        value: `${info.courses} courses`,
        note: `${info.enrollments} enrollments`,
      })),
    ];

    return {
      title: "Online Courses — Summary & Breakdown",
      subtitle: "Self-paced Catalog · Current",
      summaryText,
      chartTitle: "Courses by Category",
      chartData,
      rows,
      fileSlug: "online-courses",
    };
  }, [openKpi, yearLabel, courseSummary, upcomingClasses, assessmentData, onlineCourses]);

  const handleExportCsv = () => {
    if (!detail) return;
    const lines: string[] = [
      ["Section", "Metric", "Value", "Note"].map(escapeCsvCell).join(","),
      ["Summary", detail.title, detail.summaryText, detail.subtitle]
        .map(escapeCsvCell)
        .join(","),
      ...detail.rows.map((r) =>
        ["Detail", r.metric, r.value, r.note ?? ""].map(escapeCsvCell).join(","),
      ),
    ];

    const csvContent = "\uFEFF" + lines.join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${detail.fileSlug}-${year ?? "all-years"}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={openKpi !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[1000px] max-w-5xl">
        {detail && (
          <>
            <DialogHeader>
              <div className="flex flex-wrap items-start justify-between gap-3 pr-6">
                <div>
                  <DialogTitle className="text-lg font-bold text-slate-900">
                    {detail.title}
                  </DialogTitle>
                  <DialogDescription className="mt-1 text-xs text-slate-500">
                    {detail.subtitle}
                  </DialogDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleExportCsv}
                  className="gap-1.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </Button>
              </div>
            </DialogHeader>

            {/* Plain-language summary */}
            <div className="rounded-lg border border-blue-100 bg-blue-50/60 p-3.5 text-sm leading-relaxed text-slate-700">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-700">
                <FileText className="h-3.5 w-3.5" />
                Summary
              </div>
              {detail.summaryText}
            </div>

            {/* Mini Chart */}
            {detail.chartData.length > 0 && (
              <div className="rounded-lg border border-slate-200/80 bg-white p-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {detail.chartTitle}
                </p>
                <div className="h-[190px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={detail.chartData}
                      margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#e2e8f0"
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: "8px",
                          borderColor: "#e2e8f0",
                          fontSize: "12px",
                        }}
                      />
                      <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={42}>
                        {detail.chartData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Breakdown Table */}
            <div className="max-h-[220px] overflow-y-auto rounded-lg border border-slate-200/80">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Metric</th>
                    <th className="px-3 py-2 font-semibold">Value</th>
                    <th className="px-3 py-2 font-semibold">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detail.rows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2 font-medium text-slate-700">
                        {row.metric}
                      </td>
                      <td className="px-3 py-2 font-semibold text-slate-900">
                        {row.value}
                      </td>
                      <td className="px-3 py-2 text-slate-500">
                        {row.note || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

