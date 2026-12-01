import React from "react";
import { Link } from "react-router-dom";
import { Calendar, Users, ArrowUpRight } from "lucide-react";
import type { UpcomingClassResponse } from "@/features/coursemanagement/types/course-dashboard.types";
import { formatDashboardDate } from "@/features/coursemanagement/utils/dashboard-date.utils";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface UpcomingClassesWidgetProps {
  data: UpcomingClassResponse[];
  isLoading?: boolean;
}

export const UpcomingClassesWidget: React.FC<UpcomingClassesWidgetProps> = ({
  data = [],
  isLoading = false,
}) => {
  if (isLoading) {
    return (
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex flex-col h-[380px]">
        <Skeleton className="h-5 w-44 mb-2" />
        <Skeleton className="h-3 w-56 mb-6" />
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex flex-col justify-between h-[380px]">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div>
          <h3 className="font-semibold text-base tracking-tight text-foreground flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-500" />
            Upcoming Classes
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Scheduled to start in the upcoming timeframe
          </p>
        </div>
        <Link
          to="/classes"
          className="text-xs text-primary hover:underline flex items-center gap-1 font-medium"
        >
          View all
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {data.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
          No upcoming classes scheduled soon
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto space-y-2.5 pt-3 pr-1">
          {data.map((item) => (
            <Link
              key={item.id}
              to={`/classes/${item.id}/detail`}
              className="group flex items-center justify-between p-3 rounded-lg border border-border/60 hover:border-primary/50 hover:bg-muted/40 transition-all text-xs"
            >
              <div className="space-y-1 min-w-0 pr-3">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-foreground group-hover:text-primary transition-colors">
                    {item.code}
                  </span>
                  {item.technicalGroupName && (
                    <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4 font-normal">
                      {item.technicalGroupName}
                    </Badge>
                  )}
                  {item.brandName && (
                    <span className="text-[10px] text-muted-foreground">
                      • {item.brandName}
                    </span>
                  )}
                </div>
                <div className="text-muted-foreground truncate max-w-[240px]">
                  {item.name}
                </div>
              </div>

              <div className="text-right shrink-0 space-y-1">
                <div className="font-mono text-[11px] font-medium text-foreground">
                  {formatDashboardDate(item.expectedStartDate)}
                </div>
                <div className="flex items-center gap-1 text-[11px] text-muted-foreground justify-end">
                  <Users className="w-3 h-3" />
                  <span>
                    {item.enrolledCount ?? 0} / {item.plannedTraineeCount ?? 0} seats
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
