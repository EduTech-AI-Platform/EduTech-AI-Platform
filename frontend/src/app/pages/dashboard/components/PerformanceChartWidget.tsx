import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertCircle, RefreshCw } from "lucide-react";
import { courseDashboardApi } from "@/features/coursemanagement/api/course-dashboard.api";
import { assessmentDashboardApi } from "@/features/testmanagement/api/assessment-dashboard.api";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface PerformanceChartWidgetProps {
  year: number | null;
}

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const PerformanceChartWidget: React.FC<PerformanceChartWidgetProps> = ({
  year,
}) => {
  const [activeTab, setActiveTab] = useState<"throughput" | "techGroup">(
    "throughput",
  );

  const assessmentQuery = useQuery({
    queryKey: ["executive-dashboard", "assessment", year],
    queryFn: () =>
      assessmentDashboardApi.get(year ? { trendYear: year } : {}),
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const classAnalyticsQuery = useQuery({
    queryKey: ["executive-dashboard", "class-analytics", year],
    queryFn: () =>
      courseDashboardApi.getClassAnalytics(year ? { year } : undefined),
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const throughputData = useMemo(() => {
    const monthlyActivity = assessmentQuery.data?.monthlyActivity ?? [];
    const activityMap = new Map<number, { started: number; submitted: number }>();
    monthlyActivity.forEach((m) => {
      activityMap.set(m.month, {
        started: m.started ?? 0,
        submitted: m.submitted ?? 0,
      });
    });

    const monthlyTrends = classAnalyticsQuery.data?.monthlyTrends ?? [];
    const trendMap = new Map<number, number>();
    monthlyTrends.forEach((t, idx) => {
      // Backend returns monthNumber or index-based month
      const mNum = (t as { monthNumber?: number }).monthNumber ?? idx + 1;
      trendMap.set(mNum, t.actualCount ?? 0);
    });

    return MONTH_LABELS.map((label, idx) => {
      const month = idx + 1;
      const act = activityMap.get(month) ?? { started: 0, submitted: 0 };
      const classCount = trendMap.get(month) ?? 0;
      const completions = act.submitted + classCount;
      const completionRate =
        act.started > 0
          ? Math.round((act.submitted / act.started) * 1000) / 10
          : 0;

      return {
        label,
        completions,
        completionRate,
        started: act.started,
        submitted: act.submitted,
      };
    });
  }, [assessmentQuery.data, classAnalyticsQuery.data]);

  const techGroupData = useMemo(() => {
    const groups = classAnalyticsQuery.data?.classesByTechGroup ?? [];
    return groups.map((g) => ({
      name: g.name,
      classes: g.count ?? 0,
    }));
  }, [classAnalyticsQuery.data]);

  const isLoading =
    activeTab === "throughput"
      ? assessmentQuery.isLoading && classAnalyticsQuery.isLoading
      : classAnalyticsQuery.isLoading;

  const isError =
    activeTab === "throughput"
      ? assessmentQuery.isError && classAnalyticsQuery.isError
      : classAnalyticsQuery.isError;

  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-6 shadow-sm">
      {/* Header + Mode Switcher */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Training &amp; Assessment Performance
          </h3>
          <p className="text-xs text-slate-500">
            Cross-service completions and submission rate{" "}
            {year ? `(${year})` : "(All Years)"}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setActiveTab("throughput")}
            className={`rounded-md px-3 py-1.5 transition-colors ${
              activeTab === "throughput"
                ? "bg-white text-blue-600 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Throughput &amp; Completion
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("techGroup")}
            className={`rounded-md px-3 py-1.5 transition-colors ${
              activeTab === "techGroup"
                ? "bg-white text-blue-600 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            By Technical Group
          </button>
        </div>
      </div>

      {/* Chart Area */}
      <div className="min-h-[290px] w-full flex-1">
        {isLoading ? (
          <Skeleton className="h-full w-full rounded-xl" />
        ) : isError ? (
          <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center">
            <AlertCircle className="mb-2 h-6 w-6 text-red-500" />
            <p className="text-sm font-medium text-slate-700">
              Unable to load performance chart
            </p>
            <p className="mt-1 text-xs text-slate-400">
              course-service or assessment-service is currently offline.
            </p>
            <button
              type="button"
              onClick={() => {
                assessmentQuery.refetch();
                classAnalyticsQuery.refetch();
              }}
              className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        ) : activeTab === "throughput" ? (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={throughputData}
              margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#e2e8f0"
              />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 12, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                domain={[0, 100]}
                unit="%"
                tick={{ fontSize: 12, fill: "#10b981" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: "10px",
                  borderColor: "#e2e8f0",
                  fontSize: "12px",
                }}
              />
              <Legend
                wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
              />
              <Bar
                yAxisId="left"
                dataKey="completions"
                name="Course / Exam Completions"
                fill="#3b82f6"
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="completionRate"
                name="Submission Rate (%)"
                stroke="#10b981"
                strokeWidth={2.5}
                dot={{ r: 4, fill: "#ffffff", strokeWidth: 2 }}
                activeDot={{ r: 6 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        ) : techGroupData.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">
            No technical group data available for this year.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={techGroupData}
              margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#e2e8f0"
              />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 12, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 12, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: "10px",
                  borderColor: "#e2e8f0",
                  fontSize: "12px",
                }}
              />
              <Bar
                dataKey="classes"
                name="Total Classes"
                fill="#6366f1"
                radius={[6, 6, 0, 0]}
                maxBarSize={44}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};

