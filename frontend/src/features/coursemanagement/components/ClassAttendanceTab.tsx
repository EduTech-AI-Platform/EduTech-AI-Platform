import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  RotateCcw,
  Save,
  Users,
  XCircle,
} from "lucide-react";
import {
  attendanceApi,
  attendanceQueryKeys,
  type AttendanceStatus,
  type Cell,
  type ClassAttendanceResponse,
  type Slot,
  type UpdateItem,
} from "../api/attendance.api";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/components/ui/tooltip";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { AttendanceToolbar } from "./AttendanceToolbar";
import {
  canNavigateNext,
  canNavigatePrev,
  filterSlotsInRange,
  formatPeriodLabel,
  formatSectionHeader,
  formatToYYYYMMDD,
  getInitialAnchor,
  getMonthRange,
  getWeekNumber,
  getWeekRange,
  groupSlotsByDate,
  shiftPeriod,
  type ViewMode,
} from "../utils/attendancePeriod";

interface ClassAttendanceTabProps {
  classId: number;
  classCode: string;
  canEditAttendance?: boolean;
}

function formatTimeRange(fromTime?: string, toTime?: string): string {
  if (!fromTime && !toTime) return "";
  const from = fromTime ? fromTime.slice(0, 5) : "";
  const to = toTime ? toTime.slice(0, 5) : "";
  return `${from} - ${to}`;
}

function getStatusStyle(
  status: AttendanceStatus | null,
  applicable: boolean,
  isDirty: boolean
): string {
  if (!applicable) {
    return "bg-muted/40 text-muted-foreground/60 border-muted cursor-not-allowed";
  }
  const dirtyRing = isDirty ? "ring-2 ring-amber-500 font-bold" : "";
  switch (status) {
    case "PRESENT":
      return `bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700 font-semibold ${dirtyRing}`;
    case "ABSENT":
      return `bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-700 font-semibold ${dirtyRing}`;
    case "LATE":
      return `bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700 font-semibold ${dirtyRing}`;
    case "LEAVE":
      return `bg-blue-50 text-blue-800 border-blue-300 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-700 font-semibold ${dirtyRing}`;
    default:
      return `bg-background text-muted-foreground border-input hover:border-primary/50 ${dirtyRing}`;
  }
}

export function ClassAttendanceTab({
  classId,
  classCode,
  canEditAttendance = true,
}: ClassAttendanceTabProps) {
  const queryClient = useQueryClient();

  // View mode: "week" by default
  const [viewMode, setViewMode] = useState<ViewMode>("week");

  // Anchor date (YYYY-MM-DD) tracks current time location; null until data loads
  const [anchorDate, setAnchorDate] = useState<string | null>(null);

  // Dirty map: key = `${enrollmentId}_${date}_${sectionNo}` -> UpdateItem
  const [dirtyMap, setDirtyMap] = useState<Record<string, UpdateItem>>({});

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery<ClassAttendanceResponse>({
    queryKey: attendanceQueryKeys.matrix(classId),
    queryFn: () => attendanceApi.getClassAttendance(classId),
    retry: false,
  });

  const slots = useMemo(() => data?.slots ?? [], [data?.slots]);
  const rows = useMemo(() => data?.rows ?? [], [data?.rows]);

  // Set initial anchor date once when slots data is available
  const effectiveAnchor = useMemo(() => {
    if (anchorDate) return anchorDate;
    if (slots.length > 0) {
      return getInitialAnchor(slots);
    }
    return formatToYYYYMMDD(new Date());
  }, [anchorDate, slots]);

  const saveMutation = useMutation({
    mutationFn: (items: UpdateItem[]) =>
      attendanceApi.saveClassAttendance(classId, items),
    onSuccess: (updatedData) => {
      queryClient.setQueryData(attendanceQueryKeys.matrix(classId), updatedData);
      setDirtyMap({});
      toast.success("Attendance saved successfully.");
    },
    onError: (err: unknown) => {
      toast.error(extractApiErrorMessage(err, "Failed to save attendance."));
    },
  });

  const totalDirtyCount = Object.keys(dirtyMap).length;
  const isSaving = saveMutation.isPending;

  // Compute period range from effectiveAnchor and viewMode
  const currentRange = useMemo(() => {
    if (viewMode === "week") {
      return getWeekRange(effectiveAnchor);
    }
    if (viewMode === "month") {
      return getMonthRange(effectiveAnchor);
    }
    return {
      startDate: slots[0]?.date ?? "",
      endDate: slots[slots.length - 1]?.date ?? "",
    };
  }, [effectiveAnchor, viewMode, slots]);

  // Filter slots for current view
  const visibleSlots = useMemo(() => {
    return filterSlotsInRange(slots, currentRange, viewMode);
  }, [slots, currentRange, viewMode]);

  // Group slots by date for 2-tier header
  const dayGroups = useMemo(() => {
    return groupSlotsByDate(visibleSlots);
  }, [visibleSlots]);

  // Week number and label
  const firstSlotDate = slots[0]?.date;
  const lastSlotDate = slots[slots.length - 1]?.date;
  const weekNumber = useMemo(() => {
    if (!firstSlotDate) return 1;
    return getWeekNumber(currentRange.startDate, firstSlotDate);
  }, [currentRange.startDate, firstSlotDate]);

  const periodLabel = useMemo(() => {
    return formatPeriodLabel(currentRange, viewMode, weekNumber);
  }, [currentRange, viewMode, weekNumber]);

  // Navigation limits
  const hasPrev = useMemo(() => {
    return canNavigatePrev(currentRange, viewMode, firstSlotDate);
  }, [currentRange, viewMode, firstSlotDate]);

  const hasNext = useMemo(() => {
    return canNavigateNext(currentRange, viewMode, lastSlotDate);
  }, [currentRange, viewMode, lastSlotDate]);

  // Check if today is inside course dates
  const isTodayInCourse = useMemo(() => {
    if (!firstSlotDate || !lastSlotDate) return false;
    const today = formatToYYYYMMDD(new Date());
    return today >= firstSlotDate && today <= lastSlotDate;
  }, [firstSlotDate, lastSlotDate]);

  // Check if any dirty item belongs to another period
  const hasChangesInOtherPeriods = useMemo(() => {
    if (totalDirtyCount === 0) return false;
    const visibleSlotKeys = new Set(
      visibleSlots.map((s) => `${s.date}_${s.sectionNo}`)
    );
    return Object.values(dirtyMap).some(
      (item) => !visibleSlotKeys.has(`${item.date}_${item.sectionNo}`)
    );
  }, [dirtyMap, totalDirtyCount, visibleSlots]);

  function buildCellKey(enrollmentId: number, date: string, sectionNo: number): string {
    return `${enrollmentId}_${date}_${sectionNo}`;
  }

  function handleCellChange(
    enrollmentId: number,
    date: string,
    sectionNo: number,
    originalCell: Cell | undefined,
    newStatusStr: string
  ) {
    const newStatus: AttendanceStatus | null =
      newStatusStr === "" ? null : (newStatusStr as AttendanceStatus);

    const key = buildCellKey(enrollmentId, date, sectionNo);
    const originalStatus = originalCell?.status ?? null;

    // If new status equals original status, remove from dirty map
    if (newStatus === originalStatus) {
      setDirtyMap((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    } else {
      setDirtyMap((prev) => ({
        ...prev,
        [key]: {
          enrollmentId,
          date,
          sectionNo,
          status: newStatus,
          note: originalCell?.note ?? null,
        },
      }));
    }
  }

  function handleDiscard() {
    setDirtyMap({});
    toast.info("Discarded all unsaved changes.");
  }

  function handleSave() {
    const items = Object.values(dirtyMap);
    if (items.length === 0) return;
    saveMutation.mutate(items);
  }

  function handlePrevPeriod() {
    const newRange = shiftPeriod(currentRange, viewMode, -1);
    setAnchorDate(newRange.startDate);
  }

  function handleNextPeriod() {
    const newRange = shiftPeriod(currentRange, viewMode, 1);
    setAnchorDate(newRange.startDate);
  }

  function handleToday() {
    const todayStr = formatToYYYYMMDD(new Date());
    setAnchorDate(todayStr);
  }

  function handleViewModeChange(newMode: ViewMode) {
    setViewMode(newMode);
    // Keep anchorDate unchanged so that switching mode stays on the same date/period
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 space-y-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Loading attendance matrix...</p>
      </div>
    );
  }

  if (isError) {
    const errorMessage = extractApiErrorMessage(
      error,
      "Failed to load attendance matrix. Please try again later."
    );
    return (
      <div className="p-4 space-y-4 max-w-2xl mx-auto">
        <Alert variant="destructive">
          <AlertCircle className="h-5 w-5" />
          <AlertTitle>Unable to load attendance</AlertTitle>
          <AlertDescription className="mt-2 text-sm">
            {errorMessage}
          </AlertDescription>
        </Alert>
        <div className="flex justify-center">
          <Button
            type="button"
            variant="outline"
            disabled={isFetching}
            onClick={() => void refetch()}
            className="gap-2"
          >
            {isFetching ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RotateCcw className="h-4 w-4" />
            )}
            Retry
          </Button>
        </div>
      </div>
    );
  }

  if (slots.length === 0) {
    return (
      <div className="p-8 text-center space-y-3 border rounded-xl bg-card">
        <CalendarCheck className="h-10 w-10 text-muted-foreground mx-auto" />
        <h3 className="text-base font-semibold">No sessions scheduled</h3>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          The class ({classCode}) does not have any scheduled sessions or the calendar is not activated yet.
        </p>
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="p-8 text-center space-y-3 border rounded-xl bg-card">
        <Users className="h-10 w-10 text-muted-foreground mx-auto" />
        <h3 className="text-base font-semibold">No trainees enrolled</h3>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          The class ({classCode}) currently does not have any enrolled trainees.
        </p>
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-4">
        {/* Toolbar: View by + Period Navigation */}
        <AttendanceToolbar
          viewMode={viewMode}
          onViewModeChange={handleViewModeChange}
          periodLabel={periodLabel}
          hasPrev={hasPrev}
          hasNext={hasNext}
          onPrev={handlePrevPeriod}
          onNext={handleNextPeriod}
          onToday={handleToday}
          isTodayInCourse={isTodayInCourse}
        />

        {/* Legend bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border bg-card">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold mr-1 text-muted-foreground uppercase tracking-wider">
              Legend:
            </span>
            <Badge
              variant="outline"
              className="bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 gap-1 text-xs font-semibold"
            >
              <CheckCircle2 className="h-3 w-3" /> P: Present
            </Badge>
            <Badge
              variant="outline"
              className="bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 gap-1 text-xs font-semibold"
            >
              <XCircle className="h-3 w-3" /> A: Absent
            </Badge>
            <Badge
              variant="outline"
              className="bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 gap-1 text-xs font-semibold"
            >
              <Clock className="h-3 w-3" /> L: Late
            </Badge>
            <Badge
              variant="outline"
              className="bg-blue-50 text-blue-800 border-blue-300 dark:bg-blue-950/60 dark:text-blue-300 gap-1 text-xs font-semibold"
            >
              LV: Leave
            </Badge>
            <Badge
              variant="outline"
              className="bg-muted/50 text-muted-foreground border-muted text-xs font-medium"
            >
              N/A: Not applicable
            </Badge>
          </div>

          <div className="text-xs text-muted-foreground flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5" />
            <span>Click on a cell to set attendance status</span>
          </div>
        </div>

        {/* Matrix Table or Empty State for current period */}
        {visibleSlots.length === 0 ? (
          <div className="p-12 text-center space-y-3 border rounded-xl bg-card">
            <CalendarCheck className="h-10 w-10 text-muted-foreground mx-auto" />
            <h3 className="text-base font-semibold">No sessions in this period</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              There are no scheduled training sessions in this {viewMode === "week" ? "week" : "month"}. You can use the arrows above to navigate to another period.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border bg-card shadow-xs overflow-hidden">
            <div className="overflow-auto max-h-[calc(100vh-320px)] min-h-[300px]">
              <table className="w-full border-separate border-spacing-0 text-sm text-left">
                <thead>
                  {/* Row 1: Fixed Columns (rowSpan=2) + Day headers (colSpan=dayGroup.slots.length) */}
                  <tr className="bg-muted/90">
                    {/* Sticky column 0: STT (#) */}
                    <th
                      rowSpan={2}
                      className="sticky left-0 top-0 z-30 bg-muted px-2.5 py-2.5 font-semibold text-xs text-muted-foreground uppercase w-[50px] min-w-[50px] max-w-[50px] border-b border-r border-border/60 text-center"
                    >
                      #
                    </th>
                    {/* Sticky column 1: Trainee Code */}
                    <th
                      rowSpan={2}
                      className="sticky left-[50px] top-0 z-30 bg-muted px-3 py-2.5 font-semibold text-xs text-muted-foreground uppercase w-[110px] min-w-[110px] max-w-[110px] border-b border-r border-border/60"
                    >
                      Trainee Code
                    </th>
                    {/* Sticky column 2: Trainee Name */}
                    <th
                      rowSpan={2}
                      className="sticky left-[160px] top-0 z-30 bg-muted px-3 py-2.5 font-semibold text-xs text-muted-foreground uppercase w-[160px] min-w-[160px] max-w-[160px] border-b border-r border-border/60"
                    >
                      Full Name
                    </th>
                    {/* Sticky column 3: Enrollment Status */}
                    <th
                      rowSpan={2}
                      className="sticky left-[320px] top-0 z-30 bg-muted px-3 py-2.5 font-semibold text-xs text-muted-foreground uppercase w-[110px] min-w-[110px] max-w-[110px] border-b border-r border-border/60 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] text-center"
                    >
                      Status
                    </th>

                    {/* Day Group Headers */}
                    {dayGroups.map((dayGroup) => (
                      <th
                        key={dayGroup.date}
                        colSpan={dayGroup.slots.length}
                        className="sticky top-0 z-20 bg-muted px-2 py-1.5 text-center font-bold text-xs border-b border-r border-border/60 h-[36px]"
                      >
                        {dayGroup.dayLabel}
                      </th>
                    ))}
                  </tr>

                  {/* Row 2: Section headers for each slot */}
                  <tr className="bg-muted/80">
                    {visibleSlots.map((slot: Slot, idx: number) => {
                      const timeRange = formatTimeRange(slot.fromTime, slot.toTime);
                      return (
                        <th
                          key={`${slot.date}_${slot.sectionNo}_${idx}`}
                          className="sticky top-[36px] z-20 bg-muted/95 px-1 py-1 text-center font-medium text-[11px] text-muted-foreground border-b border-r border-border/60 min-w-[76px] h-[30px]"
                        >
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="cursor-help inline-block">
                                {formatSectionHeader(slot.sectionNo)}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent side="top">
                              <p className="text-xs font-semibold">
                                {slot.date} ({formatSectionHeader(slot.sectionNo)})
                              </p>
                              {timeRange && (
                                <p className="text-[11px] text-muted-foreground">
                                  Time: {timeRange}
                                </p>
                              )}
                            </TooltipContent>
                          </Tooltip>
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody>
                  {rows.map((row, rIdx) => {
                    // Map cells by "date_sectionNo" for direct, robust lookup
                    const cellMap = new Map<string, Cell>(
                      row.cells.map((c) => [`${c.date}_${c.sectionNo}`, c])
                    );

                    return (
                      <tr
                        key={row.enrollmentId}
                        className="hover:bg-muted/30 transition-colors"
                      >
                        {/* Sticky column 0: STT (#) */}
                        <td className="sticky left-0 z-10 bg-card px-2.5 py-2 text-xs font-medium text-muted-foreground border-b border-r border-border/60 text-center w-[50px] min-w-[50px] max-w-[50px]">
                          {rIdx + 1}
                        </td>

                        {/* Sticky column 1: Trainee Code */}
                        <td className="sticky left-[50px] z-10 bg-card px-3 py-2 font-mono text-xs font-semibold border-b border-r border-border/60 w-[110px] min-w-[110px] max-w-[110px]">
                          {row.traineeCode ?? "—"}
                        </td>

                        {/* Sticky column 2: Trainee Name */}
                        <td className="sticky left-[160px] z-10 bg-card px-3 py-2 text-xs font-medium truncate border-b border-r border-border/60 w-[160px] min-w-[160px] max-w-[160px]">
                          {row.traineeName ?? "—"}
                        </td>

                        {/* Sticky column 3: Enrollment Status */}
                        <td className="sticky left-[320px] z-10 bg-card px-3 py-2 text-xs border-b border-r border-border/60 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] text-center w-[110px] min-w-[110px] max-w-[110px]">
                          <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-medium bg-muted text-muted-foreground">
                            {row.enrollmentStatus ?? "—"}
                          </span>
                        </td>

                        {/* Visible Slot Cells */}
                        {visibleSlots.map((slot: Slot, sIdx: number) => {
                          const cell = cellMap.get(`${slot.date}_${slot.sectionNo}`);
                          const applicable = cell?.applicable ?? false;
                          const cellKey = buildCellKey(
                            row.enrollmentId,
                            slot.date,
                            slot.sectionNo
                          );
                          const isDirty = cellKey in dirtyMap;
                          const currentStatus = isDirty
                            ? dirtyMap[cellKey].status
                            : (cell?.status ?? null);

                          return (
                            <td
                              key={`${slot.date}_${slot.sectionNo}_${sIdx}`}
                              className="px-1.5 py-1.5 text-center border-b border-r border-border/60"
                            >
                              {!applicable ? (
                                <div className="h-8 w-14 mx-auto rounded border border-transparent bg-muted/40 text-muted-foreground/50 text-[11px] font-semibold flex items-center justify-center cursor-not-allowed select-none">
                                  N/A
                                </div>
                              ) : (
                                <select
                                  aria-label={`Attendance for ${row.traineeCode ?? ""} on ${slot.date} ${formatSectionHeader(slot.sectionNo)}`}
                                  value={currentStatus ?? ""}
                                  disabled={isSaving || !canEditAttendance}
                                  onChange={(e) =>
                                    handleCellChange(
                                      row.enrollmentId,
                                      slot.date,
                                      slot.sectionNo,
                                      cell,
                                      e.target.value
                                    )
                                  }
                                  className={`h-8 w-14 text-center rounded border text-xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary transition-all ${getStatusStyle(
                                    currentStatus,
                                    true,
                                    isDirty
                                  )}`}
                                >
                                  <option value="">—</option>
                                  <option value="PRESENT">P</option>
                                  <option value="ABSENT">A</option>
                                  <option value="LATE">L</option>
                                  <option value="LEAVE">LV</option>
                                </select>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Sticky Bottom Save / Discard Bar */}
        {canEditAttendance && (
          <div className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 p-3 bg-card/95 backdrop-blur border rounded-xl shadow-lg mt-3">
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!canEditAttendance || totalDirtyCount === 0 || isSaving}
                onClick={handleDiscard}
                className="gap-1.5 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Discard changes
              </Button>

              {totalDirtyCount > 0 ? (
                <span className="text-xs sm:text-sm font-medium text-amber-600 dark:text-amber-400">
                  {totalDirtyCount} unsaved {totalDirtyCount === 1 ? "change" : "changes"}
                  {hasChangesInOtherPeriods ? " (including other periods)" : ""}
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">
                  No unsaved changes
                </span>
              )}
            </div>

            <Button
              type="button"
              size="sm"
              disabled={!canEditAttendance || totalDirtyCount === 0 || isSaving}
              onClick={handleSave}
              className="gap-1.5 text-xs bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save attendance
            </Button>
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}

export default ClassAttendanceTab;
