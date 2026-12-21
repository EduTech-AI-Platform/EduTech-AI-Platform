import React, { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Users } from "lucide-react";
import { dashboardApi, type MonthlyUserStat } from "@/app/api/dashboard.api";

export const MonthlyUsersWidget: React.FC = () => {
  const [data, setData] = useState<MonthlyUserStat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashboardApi
      .getMonthlyUserStats()
      .then((res) => setData(res))
      .catch((err) => console.error("Error loading monthly user stats:", err))
      .finally(() => setLoading(false));
  }, []);
    console.log(data);


  return (
    <div className="bg-white rounded-lg shadow p-6 w-full h-full flex flex-col justify-between">
      <div className="flex items-center justify-between mb-4 pb-2 border-b">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-blue-500/10 text-blue-600">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900">
              Monthly Trainees & Instructors
            </h3>
            <p className="text-xs text-gray-500">
              Growth trend of trainees and instructors by month
            </p>
          </div>
        </div>
      </div>

      <div className="h-[280px] w-full pt-2">
        {loading ? (
          <div className="h-full flex items-center justify-center text-sm text-gray-400">
            Loading chart...
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
              <XAxis
                dataKey="month"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 12, fill: "#6b7280" }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 12, fill: "#6b7280" }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#ffffff",
                  borderRadius: "12px",
                  borderColor: "#e5e7eb",
                  boxShadow: "0 4px 12px rgba(0, 0, 0, 0.08)",
                }}
              />
              <Legend wrapperStyle={{ paddingTop: "8px" }} />
              <Bar
                dataKey="trainees"
                name="Trainees"
                fill="#3b82f6"
                radius={[4, 4, 0, 0]}
                barSize={18}
              />
              <Bar
                dataKey="instructors"
                name="Instructors"
                fill="#8b5cf6"
                radius={[4, 4, 0, 0]}
                barSize={18}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};