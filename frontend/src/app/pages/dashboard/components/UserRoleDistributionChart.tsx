import React, { useEffect, useState } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { dashboardApi, type UserRoleStat } from "@/app/api/dashboard.api";

// Bảng màu HSL chuẩn Shadcn UI / Modern Tailwind
const COLORS = [
  "hsl(221.2, 83.2%, 53.3%)", // Primary Blue
  "hsl(142.1, 76.2%, 36.3%)", // Emerald
  "hsl(37.7, 92.1%, 50.2%)",  // Amber
  "hsl(346.8, 77.2%, 49.8%)", // Rose
  "hsl(262.1, 83.3%, 57.8%)", // Violet
  "hsl(215.4, 16.3%, 46.9%)", // Muted Slate (Dùng cho OTHERS)
];

// Logic lọc bỏ role 0 user + Top 5 + OTHERS
const processChartData = (rawStats: UserRoleStat[], topN = 5): UserRoleStat[] => {
  // 1. Chỉ lấy các role có user > 0 để PieChart không bị lỗi slice 0%
  const activeStats = rawStats.filter((item) => item.userCount > 0);

  if (activeStats.length <= topN) return activeStats;

  // 2. Sắp xếp giảm dần theo số lượng user
  const sorted = [...activeStats].sort((a, b) => b.userCount - a.userCount);
  const topRoles = sorted.slice(0, topN);
  const otherRoles = sorted.slice(topN);

  const othersCount = otherRoles.reduce((sum, item) => sum + item.userCount, 0);

  if (othersCount > 0) {
    topRoles.push({
      roleName: "OTHERS",
      userCount: othersCount,
    });
  }

  return topRoles;
};

export const UserRoleDistributionChart: React.FC = () => {
  const [data, setData] = useState<UserRoleStat[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    dashboardApi
      .getUserRoleStats()
      .then((res) => {
        setData(processChartData(res, 5));
      })
      .catch((err) => console.error("Failed to fetch user role stats:", err))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex justify-center items-center h-[350px]">
        <p className="text-sm text-muted-foreground animate-pulse">Loading chart data...</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6">
      <div className="flex items-center justify-between pb-4">
        <div>
          <h3 className="font-semibold text-lg tracking-tight text-foreground">
            Top 5 User Roles Distribution
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Distribution of active users across top roles
          </p>
        </div>
      </div>

      <div className="h-[240px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={88}
              paddingAngle={4}
              dataKey="userCount"
              nameKey="roleName"
            >
              {data.map((_, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={COLORS[index % COLORS.length]}
                  className="stroke-background hover:opacity-85 transition-opacity"
                  strokeWidth={2}
                />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const item = payload[0].payload as UserRoleStat;
                  return (
                    <div className="rounded-lg border bg-popover p-2.5 shadow-md text-popover-foreground text-xs font-medium">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground">{item.roleName}:</span>
                        <span className="text-muted-foreground">{item.userCount} users</span>
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Shadcn UI Style Legend / Badges */}
      <div className="flex flex-wrap justify-center gap-3 mt-4 pt-4 border-t border-border">
        {data.map((item, index) => (
          <div
            key={item.roleName}
            className="inline-flex items-center gap-2 rounded-md border border-border px-2.5 py-1 text-xs transition-colors hover:bg-accent"
          >
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: COLORS[index % COLORS.length] }}
            />
            <span className="font-medium text-foreground">{item.roleName}</span>
            <span className="ml-1 rounded-sm bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
              {item.userCount}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};