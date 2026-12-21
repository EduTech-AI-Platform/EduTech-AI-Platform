import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { forumApi } from "../api/forum.api";
import type { TrendRange } from "../types/forum.types";

type SeriesKey = "open" | "resolved" | "answers";

export function ForumTrendWidget() {
  const [range, setRange] = useState<TrendRange>("7d");
  const [visibleSeries, setVisibleSeries] = useState<Record<SeriesKey, boolean>>({
    open: true,
    resolved: true,
    answers: true,
  });

  const trendQuery = useQuery({
    queryKey: ["forum", "stats", "trend", range],
    queryFn: () => forumApi.getTrend(range),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const data = trendQuery.data;

  const chartData = useMemo(() => {
    if (!data) return [];
    return data.labels.map((label, idx) => ({
      label,
      open: data.openCounts[idx] ?? 0,
      resolved: data.resolvedCounts[idx] ?? 0,
      answers: data.answerCounts[idx] ?? 0,
    }));
  }, [data]);

  const toggleSeries = (key: SeriesKey) => {
    setVisibleSeries((prev) => {
      const activeCount = Object.values(prev).filter(Boolean).length;
      if (prev[key] && activeCount <= 1) return prev;
      return { ...prev, [key]: !prev[key] };
    });
  };

  return (
    <div className="rounded-2xl border bg-card p-4 shadow-xs">
      {/* Header + 7d/4w toggle */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <TrendingUp className="h-4 w-4 text-blue-600" />
          <h2 className="text-sm font-semibold text-foreground">Xu hướng hoạt động</h2>
        </div>
        <div className="flex items-center rounded-lg bg-muted/60 p-0.5 text-[11px]">
          {(
            [
              { value: "7d", label: "7 ngày" },
              { value: "4w", label: "4 tuần" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setRange(opt.value)}
              className={`rounded-md px-2 py-0.5 font-medium transition ${
                range === opt.value
                  ? "bg-background font-semibold text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {trendQuery.isLoading ? (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
          </div>
          <Skeleton className="h-44 w-full rounded-xl" />
        </div>
      ) : (
        <>
          {/* 3 Pastel KPI tiles */}
          <div className="mb-3 grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-amber-50/90 px-2 py-2.5 text-center dark:bg-amber-950/40">
              <p className="text-base font-bold tabular-nums text-amber-700 dark:text-amber-300">
                +{data?.totalQuestions ?? 0}
              </p>
              <p className="mt-0.5 text-[10px] font-medium text-amber-700/80 dark:text-amber-300/80">
                Câu hỏi
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50/90 px-2 py-2.5 text-center dark:bg-emerald-950/40">
              <p className="text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                {data?.totalResolved ?? 0}
              </p>
              <p className="mt-0.5 text-[10px] font-medium text-emerald-700/80 dark:text-emerald-300/80">
                Giải quyết
              </p>
            </div>
            <div className="rounded-xl bg-blue-50/90 px-2 py-2.5 text-center dark:bg-blue-950/40">
              <p className="text-base font-bold tabular-nums text-blue-700 dark:text-blue-300">
                {data?.totalAnswers ?? 0}
              </p>
              <p className="mt-0.5 text-[10px] font-medium text-blue-700/80 dark:text-blue-300/80">
                Câu trả lời
              </p>
            </div>
          </div>

          {/* Smooth Line Chart */}
          <div className="h-[175px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 10, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    fontSize: "12px",
                    borderRadius: "10px",
                    borderColor: "#e2e8f0",
                  }}
                />
                {visibleSeries.open && (
                  <Line
                    type="monotone"
                    dataKey="open"
                    name="Open"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    dot={{ r: 3, fill: "#f59e0b", strokeWidth: 0 }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                )}
                {visibleSeries.resolved && (
                  <Line
                    type="monotone"
                    dataKey="resolved"
                    name="Resolved"
                    stroke="#10b981"
                    strokeWidth={2}
                    dot={{ r: 3, fill: "#10b981", strokeWidth: 0 }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                )}
                {visibleSeries.answers && (
                  <Line
                    type="monotone"
                    dataKey="answers"
                    name="Trả lời"
                    stroke="#2563eb"
                    strokeWidth={2}
                    dot={{ r: 3, fill: "#2563eb", strokeWidth: 0 }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Interactive Legend Pills */}
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
            {(
              [
                { key: "open", label: "Open", dot: "bg-amber-500" },
                { key: "resolved", label: "Resolved", dot: "bg-emerald-500" },
                { key: "answers", label: "Trả lời", dot: "bg-blue-600" },
              ] as const
            ).map((item) => {
              const active = visibleSeries[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggleSeries(item.key)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? "bg-background text-foreground shadow-2xs"
                      : "bg-muted/40 text-muted-foreground opacity-50"
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${item.dot}`} />
                  {item.label}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

