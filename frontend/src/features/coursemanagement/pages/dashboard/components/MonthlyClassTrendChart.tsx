import React from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import type { MonthlyClassTrendResponse } from "@/features/coursemanagement/types/course-dashboard.types";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface MonthlyClassTrendChartProps {
  data: MonthlyClassTrendResponse[];
  year?: number | null;
  isLoading?: boolean;
}

export const MonthlyClassTrendChart: React.FC<MonthlyClassTrendChartProps> = ({
  data = [],
  year,
  isLoading = false,
}) => {
  if (isLoading) {
    return (
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex flex-col h-[360px]">
        <Skeleton className="h-5 w-48 mb-2" />
        <Skeleton className="h-3 w-64 mb-6" />
        <div className="flex-1 flex items-center justify-center">
          <Skeleton className="h-full w-full rounded-lg" />
        </div>
      </div>
    );
  }

  const safeData = data || [];
  const totalActual = safeData.reduce((sum, item) => sum + (item?.actualCount ?? 0), 0);
  const totalExpected = safeData.reduce((sum, item) => sum + (item?.expectedCount ?? 0), 0);

  return (
    <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex flex-col justify-between h-[360px]">
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <div>
          <h3 className="font-semibold text-base tracking-tight text-foreground">
            Monthly Class Opening Trend {year ? `(${year})` : ""}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Planned vs Actual opened classes across 12 months
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="text-[11px] text-muted-foreground">Actual / Planned: </span>
            <span className="text-xs font-semibold text-foreground font-mono">
              {totalActual} / {totalExpected}
            </span>
          </div>
        </div>
      </div>

      <div className="h-[250px] w-full pt-4">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={safeData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="actualGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(221.2, 83.2%, 53.3%)" stopOpacity={0.4} />
                <stop offset="95%" stopColor="hsl(221.2, 83.2%, 53.3%)" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="expectedGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(37.7, 92.1%, 50.2%)" stopOpacity={0.3} />
                <stop offset="95%" stopColor="hsl(37.7, 92.1%, 50.2%)" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.6} />
            <XAxis
              dataKey="monthName"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: "hsl(215.4, 16.3%, 46.9%)" }}
            />
            <YAxis
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: "hsl(215.4, 16.3%, 46.9%)" }}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const item = payload[0].payload as MonthlyClassTrendResponse;
                  return (
                    <div className="rounded-lg border bg-popover p-3 shadow-md text-popover-foreground text-xs space-y-1.5">
                      <div className="font-semibold text-foreground border-b border-border/50 pb-1">
                        {item?.monthName} ({item?.month})
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="flex items-center gap-1.5 text-blue-500 font-medium">
                          <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />
                          Actual Opened:
                        </span>
                        <span className="font-mono font-semibold">{item?.actualCount ?? 0}</span>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="flex items-center gap-1.5 text-amber-500 font-medium">
                          <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                          Expected Planned:
                        </span>
                        <span className="font-mono font-semibold">{item?.expectedCount ?? 0}</span>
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
            <Area
              type="monotone"
              dataKey="expectedCount"
              name="Planned Target"
              stroke="hsl(37.7, 92.1%, 50.2%)"
              strokeWidth={2}
              strokeDasharray="4 4"
              fillOpacity={1}
              fill="url(#expectedGradient)"
            />
            <Area
              type="monotone"
              dataKey="actualCount"
              name="Actual Started"
              stroke="hsl(221.2, 83.2%, 53.3%)"
              strokeWidth={2.5}
              fillOpacity={1}
              fill="url(#actualGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
