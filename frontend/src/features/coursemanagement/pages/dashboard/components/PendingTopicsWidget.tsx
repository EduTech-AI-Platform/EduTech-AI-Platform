import React from "react";
import { Link } from "react-router-dom";
import { Clock, FileCode, ArrowUpRight } from "lucide-react";
import type { PendingTopicResponse } from "@/features/coursemanagement/types/course-dashboard.types";
import { formatDashboardDate } from "@/features/coursemanagement/utils/dashboard-date.utils";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface PendingTopicsWidgetProps {
  data: PendingTopicResponse[];
  isLoading?: boolean;
}

export const PendingTopicsWidget: React.FC<PendingTopicsWidgetProps> = ({
  data = [],
  isLoading = false,
}) => {
  if (isLoading) {
    return (
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex flex-col h-[360px]">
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
    <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex flex-col justify-between h-[360px]">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div>
          <h3 className="font-semibold text-base tracking-tight text-foreground flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-500" />
            Pending Syllabus Reviews
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Topics in Draft status awaiting syllabus approval & activation
          </p>
        </div>
        <Link
          to="/topics"
          className="text-xs text-primary hover:underline flex items-center gap-1 font-medium"
        >
          View all
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {data.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
          No pending draft topics requiring review
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto space-y-2.5 pt-3 pr-1">
          {data.map((item) => (
            <Link
              key={item.id}
              to={`/topics/${item.id}`}
              className="group flex items-center justify-between p-3 rounded-lg border border-border/60 hover:border-primary/50 hover:bg-muted/40 transition-all text-xs"
            >
              <div className="space-y-1 min-w-0 pr-3">
                <div className="flex items-center gap-2">
                  <FileCode className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
                  <span className="font-bold text-foreground group-hover:text-primary transition-colors">
                    {item.code}
                  </span>
                  <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4 font-normal">
                    v{item.version || "1.0"}
                  </Badge>
                  {item.technicalGroupName && (
                    <span className="text-[10px] text-muted-foreground">
                      • {item.technicalGroupName}
                    </span>
                  )}
                </div>
                <div className="text-muted-foreground truncate max-w-[260px]">
                  {item.name}
                </div>
              </div>

              <div className="text-right shrink-0 space-y-1">
                <Badge
                  variant="secondary"
                  className="text-[10px] bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300 font-mono"
                >
                  {item.daysInDraft > 0 ? `${item.daysInDraft}d in draft` : "New draft"}
                </Badge>
                {item.createdAt && (
                  <div className="text-[10px] text-muted-foreground font-mono">
                    {formatDashboardDate(item.createdAt)}
                  </div>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
