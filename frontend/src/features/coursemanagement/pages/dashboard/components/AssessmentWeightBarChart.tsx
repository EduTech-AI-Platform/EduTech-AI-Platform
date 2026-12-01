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
import type { AssessmentWeightStatResponse } from "@/features/coursemanagement/types/course-dashboard.types";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface AssessmentWeightBarChartProps {
  data: AssessmentWeightStatResponse[];
  isLoading?: boolean;
}

const PALETTE = [
  "hsl(221.2, 83.2%, 53.3%)", // Blue
  "hsl(142.1, 76.2%, 36.3%)", // Green
  "hsl(37.7, 92.1%, 50.2%)",  // Amber
  "hsl(262.1, 83.3%, 57.8%)", // Violet
  "hsl(346.8, 77.2%, 49.8%)", // Rose
];

export const AssessmentWeightBarChart: React.FC<AssessmentWeightBarChartProps> = ({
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

  return (
    <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex flex-col justify-between h-[360px]">
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <div>
          <h3 className="font-semibold text-base tracking-tight text-foreground">
            Assessment Scheme & Weight Distribution
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Average grading weight percentage across assessment categories
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary">
          {safeData.length} Categories
        </span>
      </div>

      {safeData.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
          No assessment weighting data available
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
                dataKey="assessmentTypeName"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "hsl(var(--foreground))" }}
                width={120}
              />
              <Tooltip
                cursor={{ fill: "hsl(var(--muted)/0.3)" }}
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const item = payload[0].payload as AssessmentWeightStatResponse;
                    const avgWeight = (item?.avgWeightPercent ?? 0).toFixed(1);
                    const avgQty = (item?.avgQuantity ?? 0).toFixed(1);
                    return (
                      <div className="rounded-lg border bg-popover p-2.5 shadow-md text-popover-foreground text-xs font-medium">
                        <div className="font-semibold text-foreground">{item?.assessmentTypeName || "Category"}</div>
                        <div className="text-muted-foreground mt-1">
                          Avg Weight: <span className="font-bold text-foreground">{avgWeight}%</span>
                        </div>
                        <div className="text-muted-foreground">
                          Avg Quantity: {avgQty} tasks ({item?.count ?? 0} items configured)
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Bar dataKey="avgWeightPercent" radius={[0, 6, 6, 0]} barSize={20}>
                {safeData.map((entry, index) => (
                  <Cell
                    key={`cell-${entry?.assessmentTypeName || index}`}
                    fill={PALETTE[index % PALETTE.length]}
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
