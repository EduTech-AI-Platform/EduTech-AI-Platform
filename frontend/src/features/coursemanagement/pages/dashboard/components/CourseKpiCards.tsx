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
            className="p-4 rounded-lg border bg-card text-card-foreground space-y-3"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-5 w-5 rounded" />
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
    },
    {
      title: "Active Trainees",
      value: activeTrainees.toLocaleString(),
      subtitle: `Total: ${totalTrainees} enrolled`,
      icon: Users,
    },
    {
      title: "Graduation Rate",
      value: `${graduationRate.toFixed(1)}%`,
      subtitle: "Passed of completed",
      icon: GraduationCap,
    },
    {
      title: "Attendance Rate",
      value: `${attendanceRate.toFixed(1)}%`,
      subtitle: "Avg session presence",
      icon: CalendarCheck2,
    },
    {
      title: "Active Topics",
      value: activeTopics.toLocaleString(),
      subtitle: `${totalTopics} total (${draftTopics} draft)`,
      icon: FileCode2,
    },
    {
      title: "Capacity Fill Rate",
      value: `${fillRate.toFixed(1)}%`,
      subtitle: "Actual vs planned seats",
      icon: Percent,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
      {kpis.map((item) => {
        const Icon = item.icon;
        return (
          <div
            key={item.title}
            className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-card text-card-foreground flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-medium text-muted-foreground">
                {item.title}
              </span>
              <Icon className="w-4 h-4 text-slate-400 shrink-0" />
            </div>
            <div>
              <div className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                {item.value}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1 line-clamp-1">
                {item.subtitle}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
};
