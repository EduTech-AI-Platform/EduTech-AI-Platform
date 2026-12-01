import React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import type { TechGroupTopicStatusResponse } from "@/features/coursemanagement/types/course-dashboard.types";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface TechGroupTopicStatusChartProps {
  data: TechGroupTopicStatusResponse[];
  isLoading?: boolean;
}

export const TechGroupTopicStatusChart: React.FC<TechGroupTopicStatusChartProps> = ({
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
  const totalTopics = safeData.reduce((sum, item) => sum + (item?.totalCount ?? 0), 0);

  return (
    <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex flex-col justify-between h-[360px]">
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <div>
          <h3 className="font-semibold text-base tracking-tight text-foreground">
            Topic Status by Technical Group
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Active vs In-Progress / Draft syllabuses across tech tracks
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary">
          Total: {totalTopics} topics
        </span>
      </div>

      {safeData.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
          No topic status data available
        </div>
      ) : (
        <div className="h-[250px] w-full pt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={safeData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
              <XAxis
                dataKey="techGroupName"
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
                    const item = payload[0].payload as TechGroupTopicStatusResponse;
                    return (
                      <div className="rounded-lg border bg-popover p-3 shadow-md text-popover-foreground text-xs space-y-1.5">
                        <div className="font-semibold text-foreground border-b border-border/50 pb-1">
                          {item?.techGroupName || "Tech Track"}
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                            Active Topics:
                          </span>
                          <span className="font-mono font-semibold">{item?.activeCount ?? 0}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-amber-500 font-medium flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                            Draft Topics:
                          </span>
                          <span className="font-mono font-semibold">{item?.draftCount ?? 0}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4 pt-1 border-t border-border/40 text-[11px] text-muted-foreground">
                          <span>Total Syllabuses:</span>
                          <span className="font-mono font-semibold text-foreground">{item?.totalCount ?? 0}</span>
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
                dataKey="activeCount"
                name="Active Topics"
                stackId="topic"
                fill="hsl(142.1, 76.2%, 36.3%)"
                radius={[0, 0, 0, 0]}
                barSize={32}
              />
              <Bar
                dataKey="draftCount"
                name="Draft Topics"
                stackId="topic"
                fill="hsl(37.7, 92.1%, 50.2%)"
                radius={[6, 6, 0, 0]}
                barSize={32}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
