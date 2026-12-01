import React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import type { TimeAllocationShareResponse } from "@/features/coursemanagement/types/course-dashboard.types";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface TimeAllocationRadarChartProps {
  data: TimeAllocationShareResponse[];
  isLoading?: boolean;
}

const TYPE_COLORS: Record<string, string> = {
  "Concept/Lecture": "hsl(221.2, 83.2%, 53.3%)",   // Blue
  "Assignment/Lab": "hsl(142.1, 76.2%, 36.3%)",    // Green
  "Guides/Review": "hsl(199, 89%, 48%)",           // Cyan
  "Seminar/Workshop": "hsl(262.1, 83.3%, 57.8%)",  // Violet
  "Test/Quiz": "hsl(37.7, 92.1%, 50.2%)",          // Amber
  "Exam": "hsl(346.8, 77.2%, 49.8%)",              // Rose
  "Class Meeting": "hsl(215.4, 16.3%, 46.9%)",     // Slate
};

const DEFAULT_TYPE_COLOR = "hsl(215.4, 16.3%, 46.9%)";

export const TimeAllocationRadarChart: React.FC<TimeAllocationRadarChartProps> = ({
  data = [],
  isLoading = false,
}) => {
  if (isLoading) {
    return (
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex flex-col h-[360px]">
        <Skeleton className="h-5 w-44 mb-2" />
        <Skeleton className="h-3 w-56 mb-6" />
        <div className="flex-1 flex items-center justify-center">
          <Skeleton className="h-full w-full rounded-lg" />
        </div>
      </div>
    );
  }

  const safeData = data || [];
  // Calculate total duration in hours
  const totalMinutes = safeData.reduce((sum, item) => sum + (item?.totalMinutes ?? 0), 0);
  const totalHours = (totalMinutes / 60).toFixed(1);

  return (
    <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex flex-col justify-between h-[360px]">
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <div>
          <h3 className="font-semibold text-base tracking-tight text-foreground">
            Curriculum Time Allocation Balance
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Breakdown across delivery types (Lectures, Labs, Quizzes, Workshops)
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          Total: {totalHours} hrs
        </span>
      </div>

      {safeData.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
          No delivery type allocation data found
        </div>
      ) : (
        <div className="h-[250px] w-full pt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={safeData}
              layout="vertical"
              margin={{ top: 5, right: 30, left: 40, bottom: 5 }}
            >
              <XAxis
                type="number"
                unit="%"
                domain={[0, 100]}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "hsl(215.4, 16.3%, 46.9%)" }}
              />
              <YAxis
                type="category"
                dataKey="deliveryTypeName"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "hsl(var(--foreground))" }}
                width={120}
              />
              <Tooltip
                cursor={{ fill: "hsl(var(--muted)/0.3)" }}
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const item = payload[0].payload as TimeAllocationShareResponse;
                    const mins = item?.totalMinutes ?? 0;
                    const hours = (mins / 60).toFixed(1);
                    const pct = (item?.percentage ?? 0).toFixed(1);
                    return (
                      <div className="rounded-lg border bg-popover p-2.5 shadow-md text-popover-foreground text-xs font-medium">
                        <div className="font-semibold text-foreground">{item?.deliveryTypeName || "Type"}</div>
                        <div className="text-muted-foreground mt-1">
                          Share: <span className="font-bold text-foreground">{pct}%</span>
                        </div>
                        <div className="text-muted-foreground">
                          Duration: {hours} hours ({mins} mins)
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Bar dataKey="percentage" radius={[0, 6, 6, 0]} barSize={20}>
                {safeData.map((entry, index) => (
                  <Cell
                    key={`cell-${entry?.deliveryTypeName || index}`}
                    fill={TYPE_COLORS[entry?.deliveryTypeName] || DEFAULT_TYPE_COLOR}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
