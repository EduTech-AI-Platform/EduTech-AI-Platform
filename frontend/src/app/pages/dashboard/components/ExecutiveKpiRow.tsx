import React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  BookOpen,
  ClipboardCheck,
  Clock,
  GraduationCap,
  PlayCircle,
  RefreshCw,
} from "lucide-react";
import { courseDashboardApi } from "@/features/coursemanagement/api/course-dashboard.api";
import { onlineCourseApi } from "@/features/coursemanagement/api/online-course.api";
import { assessmentDashboardApi } from "@/features/testmanagement/api/assessment-dashboard.api";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface ExecutiveKpiRowProps {
  year: number | null;
}

interface KpiCardShellProps {
  label: string;
  value: React.ReactNode;
  subtitle: React.ReactNode;
  icon: React.ReactNode;
  iconBgClass: string;
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  errorLabel?: string;
}

const KpiCardShell: React.FC<KpiCardShellProps> = ({
  label,
  value,
  subtitle,
  icon,
  iconBgClass,
  isLoading,
  isError,
  onRetry,
  errorLabel = "Service unavailable",
}) => {
  if (isLoading) {
    return (
      <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-9 w-9 rounded-lg" />
        </div>
        <Skeleton className="mt-3 h-8 w-20" />
        <Skeleton className="mt-2.5 h-3.5 w-40" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-xl border border-red-100 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {label}
          </span>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-500">
            <AlertCircle className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-red-600">{errorLabel}</span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </button>
          )}
        </div>
        <p className="mt-1.5 text-xs text-slate-400">
          Other widgets remain unaffected.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </span>
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconBgClass}`}
        >
          {icon}
        </div>
      </div>
      <div className="mt-2.5 flex items-baseline gap-2">{value}</div>
      <div className="mt-2 text-xs text-slate-500">{subtitle}</div>
    </div>
  );
};

export const ExecutiveKpiRow: React.FC<ExecutiveKpiRowProps> = ({ year }) => {
  const courseSummaryQuery = useQuery({
    queryKey: ["executive-dashboard", "course-summary", year],
    queryFn: () => courseDashboardApi.getSummary(year ? { year } : undefined),
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const courseAlertsQuery = useQuery({
    queryKey: ["executive-dashboard", "course-alerts"],
    queryFn: () => courseDashboardApi.getAlertsAndUpcoming(null, 20),
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const assessmentQuery = useQuery({
    queryKey: ["executive-dashboard", "assessment", year],
    queryFn: () =>
      assessmentDashboardApi.get(year ? { trendYear: year } : {}),
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const onlineCoursesQuery = useQuery({
    queryKey: ["executive-dashboard", "online-courses"],
    queryFn: () => onlineCourseApi.getCourses("executive-dashboard"),
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const summary = courseSummaryQuery.data;
  const upcomingCount = courseAlertsQuery.data?.upcomingClasses?.length ?? 0;

  const assessmentData = assessmentQuery.data;
  const publishedAssessments =
    assessmentData?.catalog?.find((c) => c.status === "PUBLISHED")?.count ??
    assessmentData?.openLinks ??
    0;
  const pendingGrading = assessmentData?.scores?.pendingGrading ?? 0;
  const inProgressAttempts = assessmentData?.inProgressAttempts ?? 0;

  const onlineCourses = onlineCoursesQuery.data ?? [];
  const onlineCategoriesCount = new Set(
    onlineCourses.map((c) => c.category).filter(Boolean),
  ).size;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCardShell
        label="Active Classes"
        isLoading={courseSummaryQuery.isLoading}
        isError={courseSummaryQuery.isError}
        onRetry={() => {
          courseSummaryQuery.refetch();
          courseAlertsQuery.refetch();
        }}
        errorLabel="course-service offline"
        icon={<BookOpen className="h-4 w-4 text-blue-600" />}
        iconBgClass="bg-blue-50"
        value={
          <>
            <span className="text-3xl font-bold tracking-tight text-slate-900">
              {summary?.ongoingClasses ?? 0}
            </span>
            <span className="text-sm font-medium text-slate-500">classes</span>
          </>
        }
        subtitle={
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-emerald-600">
              +{upcomingCount} upcoming
            </span>
            <span>·</span>
            <span>{summary?.completedClasses ?? 0} completed</span>
          </div>
        }
      />

      <KpiCardShell
        label="Active Trainees"
        isLoading={courseSummaryQuery.isLoading}
        isError={courseSummaryQuery.isError}
        onRetry={() => courseSummaryQuery.refetch()}
        errorLabel="course-service offline"
        icon={<GraduationCap className="h-4 w-4 text-emerald-600" />}
        iconBgClass="bg-emerald-50"
        value={
          <>
            <span className="text-3xl font-bold tracking-tight text-slate-900">
              {summary?.activeTrainees ?? 0}
            </span>
            <span className="text-sm font-medium text-slate-500">trainees</span>
          </>
        }
        subtitle={
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-emerald-600">
              {summary?.attendanceRate != null
                ? `${summary.attendanceRate.toFixed(1)}% attendance`
                : "Attendance N/A"}
            </span>
            <span>·</span>
            <span>{summary?.totalTrainees ?? 0} total</span>
          </div>
        }
      />

      <KpiCardShell
        label="Assessments & Grading"
        isLoading={assessmentQuery.isLoading}
        isError={assessmentQuery.isError}
        onRetry={() => assessmentQuery.refetch()}
        errorLabel="assessment-service offline"
        icon={<ClipboardCheck className="h-4 w-4 text-amber-600" />}
        iconBgClass="bg-amber-50"
        value={
          <>
            <span className="text-3xl font-bold tracking-tight text-slate-900">
              {publishedAssessments}
            </span>
            <span className="text-sm font-medium text-slate-500">
              assessments
            </span>
          </>
        }
        subtitle={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/80 px-2 py-0.5 text-[11px] font-medium text-amber-800">
              <Clock className="h-3 w-3" />
              {pendingGrading} pending grading
            </span>
            {inProgressAttempts > 0 && (
              <span className="text-slate-500">
                {inProgressAttempts} in progress
              </span>
            )}
          </div>
        }
      />

      <KpiCardShell
        label="Online Courses"
        isLoading={onlineCoursesQuery.isLoading}
        isError={onlineCoursesQuery.isError}
        onRetry={() => onlineCoursesQuery.refetch()}
        errorLabel="course-service offline"
        icon={<PlayCircle className="h-4 w-4 text-violet-600" />}
        iconBgClass="bg-violet-50"
        value={
          <>
            <span className="text-3xl font-bold tracking-tight text-slate-900">
              {onlineCourses.length}
            </span>
            <span className="text-sm font-medium text-slate-500">
              open courses
            </span>
          </>
        }
        subtitle={
          <span>
            <span className="font-medium text-violet-600">
              {onlineCategoriesCount} categories
            </span>{" "}
            · Open for enrollment
          </span>
        }
      />
    </div>
  );
};

