import React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import type { ClassCapacityCompareResponse } from "@/features/coursemanagement/types/course-dashboard.types";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface ClassCapacityBarChartProps {
  data: ClassCapacityCompareResponse[];
  isLoading?: boolean;
}

export const ClassCapacityBarChart: React.FC<ClassCapacityBarChartProps> = ({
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
  // Display top 8 classes with highest planned/actual
  const displayList = safeData.slice(0, 8);

  return (
    <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex flex-col justify-between h-[360px]">
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <div>
          <h3 className="font-semibold text-base tracking-tight text-foreground">
            Class Capacity: Planned vs Actual
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Trainee enrollment against planned seat quotas
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary">
          {safeData.length} Classes Analyzed
        </span>
      </div>

      {displayList.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
          No capacity comparison data available
        </div>
      ) : (
        <div className="h-[250px] w-full pt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={displayList}
              margin={{ top: 10, right: 10, left: -20, bottom: 20 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.6} />
              <XAxis
                dataKey="classCode"
                axisLine={false}
                tickLine={false}
                interval={0}
                tick={{ fontSize: 11, fill: "hsl(215.4, 16.3%, 46.9%)" }}
                angle={-20}
                textAnchor="end"
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "hsl(215.4, 16.3%, 46.9%)" }}
              />
              <Tooltip
                cursor={{ fill: "hsl(var(--muted)/0.3)" }}
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const item = payload[0].payload as ClassCapacityCompareResponse;
                    const fillRate = (item?.fillRate ?? 0).toFixed(1);
                    return (
                      <div className="rounded-lg border bg-popover p-3 shadow-md text-popover-foreground text-xs space-y-1.5">
                        <div className="font-semibold text-foreground border-b border-border/50 pb-1">
                          {item?.classCode || "Class"} - {item?.className || ""}
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-muted-foreground">Planned Seats:</span>
                          <span className="font-mono font-semibold">{item?.plannedCount ?? 0}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-blue-500 font-medium">Actual Enrolled:</span>
                          <span className="font-mono font-semibold text-blue-500">{item?.actualCount ?? 0}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4 pt-1 border-t border-border/40">
                          <span className="text-muted-foreground">Fill Rate:</span>
                          <span
                            className={`font-mono font-bold ${
                              (item?.fillRate ?? 0) >= 80 ? "text-emerald-500" : "text-amber-500"
                            }`}
                          >
                            {fillRate}%
                          </span>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Legend
                verticalAlign="top"
                align="right"
                iconType="circle"
                wrapperStyle={{ fontSize: "11px", paddingBottom: "10px" }}
              />
              <Bar
                dataKey="plannedCount"
                name="Planned Quota"
                fill="hsl(215.4, 16.3%, 65%)"
                radius={[4, 4, 0, 0]}
                barSize={18}
              />
              <Bar
                dataKey="actualCount"
                name="Actual Enrolled"
                fill="hsl(221.2, 83.2%, 53.3%)"
                radius={[4, 4, 0, 0]}
                barSize={18}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
