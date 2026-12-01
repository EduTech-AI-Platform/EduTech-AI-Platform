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
import type { NameCountResponse } from "@/features/coursemanagement/types/course-dashboard.types";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface TechGroupClassBarChartProps {
  data: NameCountResponse[];
  isLoading?: boolean;
}

const PALETTE = [
  "hsl(221.2, 83.2%, 53.3%)", // Blue
  "hsl(142.1, 76.2%, 36.3%)", // Green
  "hsl(262.1, 83.3%, 57.8%)", // Violet
  "hsl(37.7, 92.1%, 50.2%)",  // Amber
  "hsl(199, 89%, 48%)",       // Cyan
  "hsl(346.8, 77.2%, 49.8%)", // Rose
  "hsl(280, 65%, 60%)",       // Purple
];

export const TechGroupClassBarChart: React.FC<TechGroupClassBarChartProps> = ({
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
  // Sort descending by count and take top 8
  const sorted = [...safeData]
    .sort((a, b) => (b?.count ?? 0) - (a?.count ?? 0))
    .slice(0, 8);
  const total = sorted.reduce((sum, item) => sum + (item?.count ?? 0), 0);

  return (
    <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex flex-col justify-between h-[360px]">
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <div>
          <h3 className="font-semibold text-base tracking-tight text-foreground">
            Classes by Technical Group
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Distribution across top technologies and skill tracks
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300">
          Top {sorted.length} Techs
        </span>
      </div>

      {sorted.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
          No technical group class data available
        </div>
      ) : (
        <div className="h-[250px] w-full pt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={sorted} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
              <XAxis
                dataKey="name"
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
                    const item = payload[0].payload as NameCountResponse;
                    const count = item?.count ?? 0;
                    const percent = total > 0 ? ((count / total) * 100).toFixed(1) : "0";
                    return (
                      <div className="rounded-lg border bg-popover p-2.5 shadow-md text-popover-foreground text-xs font-medium">
                        <div className="font-semibold text-foreground">{item?.name || "Tech Group"}</div>
                        <div className="text-muted-foreground mt-1">
                          {count} classes ({percent}%)
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Bar dataKey="count" radius={[6, 6, 0, 0]} barSize={36}>
                {sorted.map((entry, index) => (
                  <Cell
                    key={`cell-${entry?.name || index}`}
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
