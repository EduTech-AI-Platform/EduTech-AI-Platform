import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Calendar as CalendarIcon,
  Clock,
  Loader2,
  TrendingUp,
  User,
  LayoutGrid,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { calendarApi, calendarQueryKeys } from "../../api/calendar.api";
import { CalendarStatusBadge } from "./CalendarStatusBadge";
import { GoogleCalendarView } from "./GoogleCalendarView";

interface Props {
  versionId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CalendarOverviewModal({ versionId, open, onOpenChange }: Props) {
  const [activeTab, setActiveTab] = useState<"google" | "gantt">("google");

  // Fetch full detail with dates and activities for Google Calendar view
  const {
    data: detail,
    isLoading: isLoadingDetail,
    isError: isErrorDetail,
  } = useQuery({
    queryKey: calendarQueryKeys.detail(versionId ?? -1),
    queryFn: () => calendarApi.getCalendarDetail(versionId!),
    enabled: open && versionId !== null,
  });

  // Fetch summary items for Gantt timeline
  const { data: chartData } = useQuery({
    queryKey: calendarQueryKeys.overviewChart(versionId ?? -1),
    queryFn: () => calendarApi.getOverviewChart(versionId!),
    enabled: open && versionId !== null,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-[96vw] max-w-[96vw] sm:max-w-[96vw] md:max-w-[96vw] lg:max-w-[96vw] xl:max-w-[96vw] h-[92vh] max-h-[92vh] flex flex-col p-0 overflow-hidden rounded-2xl shadow-2xl border"
        style={{
          width: "96vw",
          maxWidth: "96vw",
          height: "92vh",
          maxHeight: "92vh",
        }}
      >
        {/* Modal Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 px-6 border-b bg-card">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CalendarIcon className="h-5 w-5" />
            </div>
            <DialogHeader className="p-0 text-left">
              <div className="flex items-center gap-2.5">
                <DialogTitle className="text-lg font-bold text-foreground">
                  {detail?.calendarName || "Training Calendar"}
                </DialogTitle>
                {detail && <CalendarStatusBadge status={detail.status} />}
              </div>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Class: <strong className="text-foreground">{detail?.classCode}</strong> - {detail?.className}
                {detail?.startDate && detail?.endDate && (
                  <span className="ml-2 font-mono">
                    ({detail.startDate} &rarr; {detail.endDate})
                  </span>
                )}
              </DialogDescription>
            </DialogHeader>
          </div>

          {/* View Mode Toggle: Google/Teams Calendar vs Gantt */}
          <div className="flex items-center gap-1.5 rounded-xl border bg-muted/30 p-1">
            <Button
              type="button"
              variant={activeTab === "google" ? "default" : "ghost"}
              size="sm"
              onClick={() => setActiveTab("google")}
              className="h-8 gap-2 text-xs font-semibold"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Calendar View (Teams/Google)
            </Button>
            <Button
              type="button"
              variant={activeTab === "gantt" ? "default" : "ghost"}
              size="sm"
              onClick={() => setActiveTab("gantt")}
              className="h-8 gap-2 text-xs font-semibold"
            >
              <TrendingUp className="h-3.5 w-3.5" />
              Timeline Gantt
            </Button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-hidden p-4 bg-muted/10 flex flex-col">
          {isLoadingDetail && (
            <div className="flex-1 flex items-center justify-center text-muted-foreground gap-2">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <span className="text-sm font-medium">Loading interactive calendar...</span>
            </div>
          )}

          {isErrorDetail && (
            <div className="flex-1 flex items-center justify-center text-destructive">
              <p>Failed to load calendar data. Please close and try again.</p>
            </div>
          )}

          {detail && activeTab === "google" && (
            <div className="flex-1 h-full overflow-hidden">
              <GoogleCalendarView calendarDetail={detail} />
            </div>
          )}

          {chartData && activeTab === "gantt" && (
            <div className="flex-1 overflow-y-auto space-y-3 p-2 max-w-4xl mx-auto w-full">
              {chartData.items.map((item, idx) => {
                const isEvent = item.blockType === "EVENT";
                return (
                  <div
                    key={item.blockId || idx}
                    className={`rounded-xl border p-4 transition-all hover:shadow-xs ${
                      isEvent
                        ? "bg-purple-50/40 border-purple-200 dark:bg-purple-950/20 dark:border-purple-800"
                        : "bg-card border-border"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                          {idx + 1}
                        </span>
                        <h4 className="font-semibold text-sm sm:text-base text-foreground">
                          {item.title}
                        </h4>
                        <Badge
                          variant="secondary"
                          className={
                            isEvent
                              ? "bg-purple-100 text-purple-700 dark:bg-purple-900/60 dark:text-purple-300"
                              : "bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300"
                          }
                        >
                          {item.blockType}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" />
                        <span>{item.durationDays} learning days</span>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground border-t pt-2.5">
                      <div className="flex items-center gap-1.5 font-medium text-foreground">
                        <span>{item.startDate || "TBD"}</span>
                        <span>&rarr;</span>
                        <span>{item.endDate || "TBD"}</span>
                      </div>

                      {item.trainerNames && item.trainerNames.length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <User className="h-3.5 w-3.5 text-muted-foreground" />
                          <span>Trainers: {item.trainerNames.join(", ")}</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
