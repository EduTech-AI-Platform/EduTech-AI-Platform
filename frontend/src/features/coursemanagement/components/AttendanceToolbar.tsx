import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/components/ui/tooltip";
import { cn } from "@/shared/lib/utils";
import type { ViewMode } from "../utils/attendancePeriod";

interface AttendanceToolbarProps {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  periodLabel: string;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  isTodayInCourse: boolean;
}

export function AttendanceToolbar({
  viewMode,
  onViewModeChange,
  periodLabel,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onToday,
  isTodayInCourse,
}: AttendanceToolbarProps) {
  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Title and description */}
        <div>
          <h2 className="text-lg font-bold text-foreground">Attendance Matrix</h2>
          <p className="text-xs text-muted-foreground">
            Track and manage trainee attendance for all scheduled sessions
          </p>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented View by */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">View by</span>
            <div className="inline-flex items-center rounded-lg border bg-muted/60 p-0.5 text-muted-foreground">
              <button
                type="button"
                onClick={() => onViewModeChange("week")}
                className={cn(
                  "px-3 py-1 text-xs font-medium rounded-md transition-all",
                  viewMode === "week"
                    ? "bg-background text-foreground shadow-xs font-semibold"
                    : "hover:text-foreground"
                )}
              >
                Week
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange("month")}
                className={cn(
                  "px-3 py-1 text-xs font-medium rounded-md transition-all",
                  viewMode === "month"
                    ? "bg-background text-foreground shadow-xs font-semibold"
                    : "hover:text-foreground"
                )}
              >
                Month
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange("full")}
                className={cn(
                  "px-3 py-1 text-xs font-medium rounded-md transition-all",
                  viewMode === "full"
                    ? "bg-background text-foreground shadow-xs font-semibold"
                    : "hover:text-foreground"
                )}
              >
                Full Course
              </button>
            </div>
          </div>

          {/* Time Navigation (hidden in full mode) */}
          {viewMode !== "full" ? (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={!hasPrev}
                onClick={onPrev}
                aria-label="Previous period"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>

              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border bg-background text-xs font-semibold min-w-[210px] justify-center shadow-xs">
                <CalendarIcon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="truncate">{periodLabel}</span>
              </div>

              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={!hasNext}
                onClick={onNext}
                aria-label="Next period"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>

              <Tooltip>
                <TooltipTrigger asChild>
                  <span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs font-medium"
                      disabled={!isTodayInCourse}
                      onClick={onToday}
                    >
                      Today
                    </Button>
                  </span>
                </TooltipTrigger>
                {!isTodayInCourse && (
                  <TooltipContent side="top">
                    <p className="text-xs">Today is outside the course schedule</p>
                  </TooltipContent>
                )}
              </Tooltip>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border bg-background text-xs font-semibold text-muted-foreground shadow-xs">
              <CalendarIcon className="h-3.5 w-3.5" />
              <span>Full course</span>
            </div>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}

export default AttendanceToolbar;
