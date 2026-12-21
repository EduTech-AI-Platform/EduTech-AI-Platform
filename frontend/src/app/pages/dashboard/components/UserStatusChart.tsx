import React, { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { dashboardApi, type UserStatusStat } from "@/app/api/dashboard.api";

const STATUS_COLORS: Record<string, string> = {
  ACTIVE: "hsl(142.1, 76.2%, 36.3%)",   // Emerald Green
  INACTIVE: "hsl(215.4, 16.3%, 46.9%)", // Slate Gray
};

export const UserStatusChart: React.FC = () => {
  const [data, setData] = useState<UserStatusStat[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    dashboardApi
      .getUserStatusStats()
      .then((res) => {
        setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch user status stats:", err);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex justify-center items-center h-[350px]">
        <p className="text-sm text-muted-foreground animate-pulse">Loading status chart...</p>
      </div>
    );
  }

  const totalUsers = data.reduce((acc, curr) => acc + curr.count, 0);

  return (
    <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex flex-col justify-between">
      <div className="flex items-center justify-between pb-4 border-b border-border mb-2">
        <div>
          <h3 className="font-semibold text-lg tracking-tight text-foreground">
            User Status Overview
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Active vs Inactive account distribution
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          Total: {totalUsers}
        </span>
      </div>

      <div className="h-[240px] w-full pt-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <XAxis 
              dataKey="status" 
              axisLine={false} 
              tickLine={false} 
              tick={{ fontSize: 12, fill: "hsl(215.4, 16.3%, 46.9%)" }}
            />
            <YAxis 
              allowDecimals={false} 
              axisLine={false} 
              tickLine={false} 
              tick={{ fontSize: 12, fill: "hsl(215.4, 16.3%, 46.9%)" }}
            />
            <Tooltip
              cursor={{ fill: "transparent" }}
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const item = payload[0].payload as UserStatusStat;
                  return (
                    <div className="rounded-lg border bg-popover p-2.5 shadow-md text-popover-foreground text-xs font-medium">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground">{item.status}:</span>
                        <span className="text-muted-foreground">{item.count} users</span>
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />
            <Bar dataKey="count" radius={[6, 6, 0, 0]} barSize={40}>
              {data.map((entry) => (
                <Cell
                  key={`cell-${entry.status}`}
                  fill={STATUS_COLORS[entry.status] || "hsl(215.4, 16.3%, 46.9%)"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Legend / Badges */}
      <div className="flex flex-wrap justify-center gap-3 pt-4 border-t border-border mt-4">
        {data.map((item) => (
          <div
            key={item.status}
            className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-1 text-xs transition-colors hover:bg-accent"
          >
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{
                backgroundColor: STATUS_COLORS[item.status] || "hsl(215.4, 16.3%, 46.9%)",
              }}
            />
            <span className="font-semibold text-foreground">{item.status}</span>
            <span className="ml-1 rounded-sm bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
              {item.count}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};