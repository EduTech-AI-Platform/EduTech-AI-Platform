import React from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, AlertCircle, ArrowUpRight, CheckCircle2 } from "lucide-react";
import type { AtRiskClassResponse } from "@/features/coursemanagement/types/course-dashboard.types";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface AtRiskAlertsWidgetProps {
  data: AtRiskClassResponse[];
  isLoading?: boolean;
}

export const AtRiskAlertsWidget: React.FC<AtRiskAlertsWidgetProps> = ({
  data = [],
  isLoading = false,
}) => {
  if (isLoading) {
    return (
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex flex-col h-[380px]">
        <Skeleton className="h-5 w-44 mb-2" />
        <Skeleton className="h-3 w-56 mb-6" />
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  const safeData = data || [];

  return (
    <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 flex flex-col justify-between h-[380px]">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div>
          <h3 className="font-semibold text-base tracking-tight text-foreground flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            Operational Risk Watchlist
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Classes with high dropout (&gt;20%) or low attendance (&lt;80%)
          </p>
        </div>
        <span
          className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
            safeData.length > 0
              ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
              : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
          }`}
        >
          {safeData.length > 0 ? `${safeData.length} At-Risk` : "All Healthy"}
        </span>
      </div>

      {safeData.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
          <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950 flex items-center justify-center text-emerald-600 mb-2">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <p className="text-sm font-medium text-foreground">Zero Classes At Risk</p>
          <p className="text-xs text-muted-foreground max-w-xs mt-1">
            All active training classes maintain acceptable attendance rates and safe retention levels.
          </p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto space-y-2.5 pt-3 pr-1">
          {safeData.map((item, idx) => {
            const isDropoutRisk = item?.riskType === "HIGH_DROPOUT";
            const attRate = item?.attendanceRate != null ? item.attendanceRate.toFixed(1) : null;
            const dropRate = item?.dropoutRate != null ? item.dropoutRate.toFixed(1) : null;

            return (
              <Link
                key={item?.id ?? `risk-${idx}`}
                to={`/classes/${item?.id}/detail`}
                className={`group flex items-start justify-between p-3 rounded-lg border transition-all text-xs ${
                  isDropoutRisk
                    ? "border-rose-200 bg-rose-50/50 hover:bg-rose-50 dark:border-rose-900/40 dark:bg-rose-950/20"
                    : "border-amber-200 bg-amber-50/50 hover:bg-amber-50 dark:border-amber-900/40 dark:bg-amber-950/20"
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0 pr-2">
                  <div className="mt-0.5 shrink-0">
                    {isDropoutRisk ? (
                      <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-foreground group-hover:text-primary transition-colors">
                        {item?.code || "Class"}
                      </span>
                      <span className="text-[11px] text-muted-foreground truncate max-w-[150px]">
                        {item?.name || ""}
                      </span>
                    </div>
                    <p className="text-[11px] text-foreground/80 font-medium">
                      {item?.riskReason || "Attention required"}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0 flex flex-col items-end gap-1">
                  {attRate != null && (
                    <span className="text-[11px] font-mono text-muted-foreground">
                      Att: <strong className="text-foreground">{attRate}%</strong>
                    </span>
                  )}
                  {dropRate != null && (
                    <span className="text-[11px] font-mono text-rose-600 font-semibold">
                      Drop: {dropRate}%
                    </span>
                  )}
                  <ArrowUpRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary mt-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
};
