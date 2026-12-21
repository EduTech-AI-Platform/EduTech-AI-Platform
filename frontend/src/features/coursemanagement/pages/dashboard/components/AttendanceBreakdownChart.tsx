import React from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import type { NameCountResponse } from "@/features/coursemanagement/types/course-dashboard.types";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface AttendanceBreakdownChartProps {
  data: NameCountResponse[];
  isLoading?: boolean;
}

const ATTENDANCE_COLORS: Record<string, string> = {
  PRESENT: "hsl(142.1, 76.2%, 36.3%)", // Emerald
  LATE: "hsl(37.7, 92.1%, 50.2%)",     // Amber
  LEAVE: "hsl(221.2, 83.2%, 53.3%)",   // Blue
  ABSENT: "hsl(346.8, 77.2%, 49.8%)",  // Rose
};

const DEFAULT_ATTENDANCE_COLOR = "hsl(215.4, 16.3%, 46.9%)";

export const AttendanceBreakdownChart: React.FC<AttendanceBreakdownChartProps> = ({
  data = [],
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
  const totalSessions = safeData.reduce((sum, item) => sum + (item?.count ?? 0), 0);

  return (
    <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex flex-col justify-between h-[360px]">
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <div>
          <h3 className="font-semibold text-base tracking-tight text-foreground">
            Attendance Discipline Breakdown
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Presence, punctuality, approved leaves, and unauthorized absences
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          Total: {totalSessions.toLocaleString()} check-ins
        </span>
      </div>

      {totalSessions === 0 ? (
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
          No attendance records available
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
                      fill={ATTENDANCE_COLORS[(entry?.name || "").toUpperCase()] || DEFAULT_ATTENDANCE_COLOR}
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
                      const percent = totalSessions > 0 ? ((count / totalSessions) * 100).toFixed(1) : "0";
                      return (
                        <div className="rounded-lg border bg-popover p-2.5 shadow-md text-popover-foreground text-xs font-medium">
                          <div className="font-semibold text-foreground">{item?.name || "Status"}</div>
                          <div className="text-muted-foreground mt-1">
                            {count.toLocaleString()} check-ins ({percent}%)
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
              <span className="text-xl font-bold text-foreground">
                {totalSessions > 9999 ? `${(totalSessions / 1000).toFixed(1)}k` : totalSessions}
              </span>
              <span className="text-[11px] text-muted-foreground">Records</span>
            </div>
          </div>

          {/* Breakdown items */}
          <div className="flex flex-col gap-2 min-w-[140px]">
            {safeData.map((item, idx) => {
              const color = ATTENDANCE_COLORS[(item?.name || "").toUpperCase()] || DEFAULT_ATTENDANCE_COLOR;
              const count = item?.count ?? 0;
              const percent = totalSessions > 0 ? ((count / totalSessions) * 100).toFixed(1) : "0";
              return (
                <div key={item?.name ?? `att-${idx}`} className="flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <span className="font-medium text-foreground">{item?.name}</span>
                  </div>
                  <span className="text-muted-foreground font-mono">
                    {count} ({percent}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
