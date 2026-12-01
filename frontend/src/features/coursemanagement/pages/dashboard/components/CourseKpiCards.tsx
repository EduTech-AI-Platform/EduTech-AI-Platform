import React from "react";
import {
  BookOpen,
  Users,
  GraduationCap,
  CalendarCheck2,
  FileCode2,
  Percent,
} from "lucide-react";
import type { CourseDashboardSummaryResponse } from "@/features/coursemanagement/types/course-dashboard.types";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface CourseKpiCardsProps {
  summary: CourseDashboardSummaryResponse | null;
  isLoading?: boolean;
}

export const CourseKpiCards: React.FC<CourseKpiCardsProps> = ({
  summary,
  isLoading = false,
}) => {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="p-4 rounded-xl border bg-card text-card-foreground shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-8 w-8 rounded-lg" />
            </div>
            <Skeleton className="h-7 w-16" />
            <Skeleton className="h-3 w-28" />
          </div>
        ))}
      </div>
    );
  }

  const safe = summary || {};
  const ongoingClasses = safe.ongoingClasses ?? safe.activeClasses ?? 0;
  const totalClasses = safe.totalClasses ?? 0;
  const activeTrainees = safe.activeTrainees ?? 0;
  const totalTrainees = safe.totalTrainees ?? 0;
  const graduationRate = safe.graduationRate ?? 0;
  const attendanceRate = safe.attendanceRate ?? 0;
  const activeTopics = safe.activeTopics ?? 0;
  const draftTopics = safe.draftTopics ?? 0;
  const totalTopics = safe.totalTopics ?? (activeTopics + draftTopics);
  const fillRate = safe.enrollmentCapacityRate ?? safe.avgCapacityFillRate ?? 0;

  const kpis = [
    {
      title: "Ongoing Classes",
      value: ongoingClasses.toLocaleString(),
      subtitle: `Total: ${totalClasses} classes (${safe.completedClasses ?? 0} done)`,
      icon: BookOpen,
      iconBg: "bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400",
      accentBorder: "border-l-4 border-l-blue-500",
    },
    {
      title: "Active Trainees",
      value: activeTrainees.toLocaleString(),
      subtitle: `Total: ${totalTrainees} enrolled`,
      icon: Users,
      iconBg: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400",
      accentBorder: "border-l-4 border-l-emerald-500",
    },
    {
      title: "Graduation Rate",
      value: `${graduationRate.toFixed(1)}%`,
      subtitle: "Passed of completed",
      icon: GraduationCap,
      iconBg: "bg-violet-50 text-violet-600 dark:bg-violet-950 dark:text-violet-400",
      accentBorder: "border-l-4 border-l-violet-500",
    },
    {
      title: "Attendance Rate",
      value: `${attendanceRate.toFixed(1)}%`,
      subtitle: "Avg session presence",
      icon: CalendarCheck2,
      iconBg: "bg-teal-50 text-teal-600 dark:bg-teal-950 dark:text-teal-400",
      accentBorder: "border-l-4 border-l-teal-500",
    },
    {
      title: "Active Topics",
      value: activeTopics.toLocaleString(),
      subtitle: `${totalTopics} total (${draftTopics} draft)`,
      icon: FileCode2,
      iconBg: "bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400",
      accentBorder: "border-l-4 border-l-amber-500",
    },
    {
      title: "Capacity Fill Rate",
      value: `${fillRate.toFixed(1)}%`,
      subtitle: "Actual vs planned seats",
      icon: Percent,
      iconBg: "bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-400",
      accentBorder: "border-l-4 border-l-sky-500",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
      {kpis.map((kpi, idx) => {
        const IconComponent = kpi.icon;
        return (
          <div
            key={idx}
            className={`p-4 rounded-xl border bg-card text-card-foreground shadow-sm flex flex-col justify-between transition-all hover:shadow-md ${kpi.accentBorder}`}
          >
            <div className="flex items-center justify-between pb-2">
              <span className="text-xs font-medium text-muted-foreground">
                {kpi.title}
              </span>
              <div className={`p-2 rounded-lg ${kpi.iconBg}`}>
                <IconComponent className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold tracking-tight text-foreground">
                {kpi.value}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1 truncate">
                {kpi.subtitle}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
};
