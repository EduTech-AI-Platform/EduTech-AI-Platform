import React from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import type { NameCountResponse } from "@/features/coursemanagement/types/course-dashboard.types";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface TraineeOutcomeDonutChartProps {
  data: NameCountResponse[];
  totalEnrollments?: number;
  passedCount?: number;
  failedCount?: number;
  dropoutCount?: number;
  isLoading?: boolean;
}

const OUTCOME_COLORS: Record<string, string> = {
  PASSED: "hsl(142.1, 76.2%, 36.3%)",      // Emerald
  FAILED: "hsl(346.8, 77.2%, 49.8%)",      // Rose
  DROPPED_OUT: "hsl(37.7, 92.1%, 50.2%)",  // Amber
  ACTIVE: "hsl(221.2, 83.2%, 53.3%)",      // Blue
  ENROLLED: "hsl(262.1, 83.3%, 57.8%)",    // Violet
  IN_PROGRESS: "hsl(199, 89%, 48%)",       // Cyan
};

const DEFAULT_COLOR = "hsl(215.4, 16.3%, 46.9%)";

export const TraineeOutcomeDonutChart: React.FC<TraineeOutcomeDonutChartProps> = ({
  data = [],
  totalEnrollments = 0,
  passedCount = 0,
  failedCount = 0,
  dropoutCount = 0,
  isLoading = false,
}) => {
  if (isLoading) {
    return (
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex flex-col h-[360px]">
        <Skeleton className="h-5 w-44 mb-2" />
        <Skeleton className="h-3 w-56 mb-6" />
        <div className="flex-1 flex items-center justify-center">
          <Skeleton className="h-44 w-44 rounded-full" />
        </div>
      </div>
    );
  }

  const safeData = data || [];
  const calculatedTotal = safeData.reduce((sum, item) => sum + (item?.count ?? 0), 0);
  const total = totalEnrollments || calculatedTotal;

  return (
    <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex flex-col justify-between h-[360px]">
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <div>
          <h3 className="font-semibold text-base tracking-tight text-foreground">
            Trainee Outcome Breakdown
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Graduation success, failure, dropout and in-progress rates
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary">
          Total: {total}
        </span>
      </div>

      {total === 0 ? (
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
          No trainee outcome records found
        </div>
      ) : (
        <div className="flex-1 flex flex-col sm:flex-row items-center justify-center gap-6 pt-4">
          <div className="h-[200px] w-[200px] relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={safeData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={80}
                  paddingAngle={3}
                  dataKey="count"
                  nameKey="name"
                >
                  {safeData.map((entry) => (
                    <Cell
                      key={`cell-${entry.name}`}
                      fill={OUTCOME_COLORS[(entry?.name || "").toUpperCase()] || DEFAULT_COLOR}
                      className="stroke-background hover:opacity-85 transition-opacity"
                      strokeWidth={2}
                    />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const item = payload[0].payload as NameCountResponse;
                      const count = item?.count ?? 0;
                      const percent = total > 0 ? ((count / total) * 100).toFixed(1) : "0";
                      return (
                        <div className="rounded-lg border bg-popover p-2.5 shadow-md text-popover-foreground text-xs font-medium">
                          <div className="font-semibold text-foreground">{item?.name || "Outcome"}</div>
                          <div className="text-muted-foreground mt-1">
                            {count} trainees ({percent}%)
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-2xl font-bold text-foreground">{total}</span>
              <span className="text-[11px] text-muted-foreground">Trainees</span>
            </div>
          </div>

          {/* Quick Metrics Breakdown */}
          <div className="flex flex-col gap-2 min-w-[150px]">
            <div className="flex items-center justify-between text-xs pb-1 border-b border-border/40">
              <span className="flex items-center gap-1.5 text-emerald-600 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                Passed:
              </span>
              <span className="font-mono font-semibold">{passedCount ?? 0}</span>
            </div>
            <div className="flex items-center justify-between text-xs pb-1 border-b border-border/40">
              <span className="flex items-center gap-1.5 text-rose-600 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                Failed:
              </span>
              <span className="font-mono font-semibold">{failedCount ?? 0}</span>
            </div>
            <div className="flex items-center justify-between text-xs pb-1 border-b border-border/40">
              <span className="flex items-center gap-1.5 text-amber-600 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                Dropped out:
              </span>
              <span className="font-mono font-semibold">{dropoutCount ?? 0}</span>
            </div>
            {safeData
              .filter((d) => !["PASSED", "FAILED", "DROPPED_OUT"].includes((d?.name || "").toUpperCase()))
              .map((item, idx) => (
                <div key={item?.name ?? `outcome-${idx}`} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-muted-foreground font-medium">
                    <span
                      className="w-2.5 h-2.5 rounded-full inline-block"
                      style={{
                        backgroundColor: OUTCOME_COLORS[(item?.name || "").toUpperCase()] || DEFAULT_COLOR,
                      }}
                    />
                    {item?.name}:
                  </span>
                  <span className="font-mono font-semibold">{item?.count ?? 0}</span>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};
