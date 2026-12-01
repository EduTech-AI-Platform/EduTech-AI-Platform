import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  FileSpreadsheet,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  Sliders,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { calendarApi, calendarQueryKeys } from "../../api/calendar.api";
import { CalendarStatusBadge } from "../../components/calendar/CalendarStatusBadge";
import { GoogleCalendarView } from "../../components/calendar/GoogleCalendarView";
import { ActivateCalendarWizardModal } from "../../components/calendar/ActivateCalendarWizardModal";
import type {
  CalendarActivateRequest,
  CalendarBlockResponse,
  CalendarDayResponse,
} from "../../types/calendar.types";
import { formatDisplayDate } from "../../utils/calendar-editor.utils";

export function CalendarDetailPage() {
  const { classId, versionId } = useParams<{
    classId: string;
    versionId: string;
  }>();
  const navigate = useNavigate();

  const cId = Number(classId);
  const vId = Number(versionId);
  const queryClient = useQueryClient();
  const [viewLayout, setViewLayout] = useState<"calendar" | "list">("calendar");
  const [isActivateOpen, setIsActivateOpen] = useState(false);

  const {
    data: detail,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: calendarQueryKeys.detail(vId),
    queryFn: () => calendarApi.getDetail(vId),
    enabled: Boolean(vId),
  });

  const activateMutation = useMutation({
    mutationFn: (payload: CalendarActivateRequest) =>
      calendarApi.activate(vId, payload),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["class_activity"] });
      toast.success(
        `Calendar version ${res.version || ""} activated successfully!`,
      );
      setIsActivateOpen(false);
      void refetch();
      void queryClient.invalidateQueries({
        queryKey: calendarQueryKeys.versions(cId),
      });
      void queryClient.invalidateQueries({ queryKey: ["trainingClasses"] });
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message || "Failed to activate calendar version.",
      );
    },
  });

  const handleExport = async (type: "standard" | "detailed") => {
    if (!detail) return;
    try {
      toast.loading("Exporting Excel calendar (.xlsx)...", { id: "export" });
      const blob = await calendarApi.exportCalendar(detail.id, type);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        type === "detailed"
          ? `${detail.calendarName}.xlsx`
          : `${detail.calendarName}_overview.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success("Calendar exported successfully!", { id: "export" });
    } catch {
      toast.error("Export failed.", { id: "export" });
    }
  };

  return (
    <MainLayout
      pathName={{
        classes: "Class List",
        detail: "Class Details",
        calendar: "Calendar Detail",
      }}
    >
      <div className="w-full space-y-6">
        {/* Navigation & Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9 shrink-0"
              onClick={() => navigate(`/classes/${cId}/detail`)}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-bold text-foreground">
                  {detail ? detail.calendarName : "Calendar Detail"}
                </h1>
                {detail && <CalendarStatusBadge status={detail.status} />}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Class:{" "}
                <span className="font-semibold text-foreground">
                  {detail?.classCode}
                </span>{" "}
                - {detail?.className}
              </p>
            </div>
          </div>

          {detail && (
            <div className="flex flex-wrap items-center gap-2">
              {/* Layout Switcher */}
              <div className="flex items-center rounded-lg border bg-muted/30 p-0.5">
                <Button
                  type="button"
                  variant={viewLayout === "calendar" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setViewLayout("calendar")}
                  className="h-8 gap-1.5 text-xs font-semibold"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Calendar
                </Button>
                <Button
                  type="button"
                  variant={viewLayout === "list" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setViewLayout("list")}
                  className="h-8 gap-1.5 text-xs font-semibold"
                >
                  <List className="h-3.5 w-3.5" />
                  Module List
                </Button>
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2">
                    <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                    Export Excel
                    <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={() => handleExport("detailed")}
                    className="gap-2 cursor-pointer font-medium"
                  >
                    <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                    Detailed Schedule (.xlsx)
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => handleExport("standard")}
                    className="gap-2 cursor-pointer"
                  >
                    <Download className="h-4 w-4 text-muted-foreground" />
                    Overview Schedule (.xlsx)
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Button
                size="sm"
                onClick={() =>
                  navigate(`/classes/${cId}/calendars/${vId}/adjust`)
                }
                className="gap-2"
              >
                <Sliders className="h-4 w-4" />
                Adjust Calendar
              </Button>

              {detail.status === "DRAFT" && (
                <Button
                  size="sm"
                  onClick={() => setIsActivateOpen(true)}
                  className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-sm"
                >
                  <CheckCircle className="h-4 w-4" />
                  Activate
                </Button>
              )}
            </div>
          )}
        </div>

        {isLoading && (
          <div className="flex items-center justify-center p-20 text-muted-foreground gap-2">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <span>Loading calendar detail...</span>
          </div>
        )}

        {isError && (
          <div className="p-12 text-center border rounded-xl bg-destructive/5 space-y-3">
            <p className="text-destructive font-medium">
              Failed to load calendar details.
            </p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        )}

        {detail && viewLayout === "calendar" && (
          <div className="w-full">
            <GoogleCalendarView calendarDetail={detail} />
          </div>
        )}

        {detail && viewLayout === "list" && (
          <>
            {/* Summary Metadata Card */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl border bg-card text-sm">
              <div>
                <p className="text-xs text-muted-foreground font-medium">
                  Class Start Date
                </p>
                <p className="font-semibold text-foreground mt-0.5">
                  {detail.classStartDate || "N/A"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium">
                  Actual Learning Start
                </p>
                <p className="font-semibold text-foreground mt-0.5">
                  {detail.actualLearningStartDate || "N/A"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium">
                  Total Learning Days
                </p>
                <p className="font-semibold text-foreground mt-0.5">
                  {detail.totalDays} days
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium">
                  Schedule Timeline
                </p>
                <p className="font-semibold text-foreground mt-0.5">
                  {detail.startDate || "TBD"} &rarr; {detail.endDate || "TBD"}
                </p>
              </div>
            </div>

            {/* Blocks Accordion */}
            <div className="space-y-4">
              {detail.calendarBlocks.map((block) => (
                <BlockDetailCard
                  key={block.id || block.sequenceNo}
                  block={block}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Modal Activate Wizard */}
      {detail && (
        <ActivateCalendarWizardModal
          open={isActivateOpen}
          versionId={detail.id}
          versionName={detail.calendarName}
          pending={activateMutation.isPending}
          onOpenChange={setIsActivateOpen}
          onConfirm={(payload) => activateMutation.mutate(payload)}
        />
      )}
    </MainLayout>
  );
}

function BlockDetailCard({ block }: { block: CalendarBlockResponse }) {
  const [expanded, setExpanded] = useState(true);
  const isEvent = block.blockType === "EVENT";

  return (
    <div
      className={`rounded-xl border overflow-hidden transition-all ${
        isEvent
          ? "border-purple-200 bg-purple-50/20 dark:border-purple-900/40"
          : "border-border bg-card"
      }`}
    >
      {/* Block Header */}
      <div
        onClick={() => setExpanded(!expanded)}
        className="flex flex-wrap items-center justify-between gap-3 p-4 cursor-pointer hover:bg-muted/30 select-none border-b"
      >
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" className="h-6 w-6 p-0">
            {expanded ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            )}
          </Button>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono font-bold text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                #{block.sequenceNo}
              </span>
              <h3 className="font-bold text-base text-foreground">
                {block.title}
              </h3>
              <Badge
                variant="secondary"
                className={
                  isEvent
                    ? "bg-purple-100 text-purple-700 text-xs"
                    : "bg-blue-100 text-blue-700 text-xs"
                }
              >
                {block.blockType}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mt-1">
              {block.slotPatternName && (
                <p>
                  Slot Time:{" "}
                  <span className="font-medium text-foreground">
                    {block.slotPatternName}
                  </span>
                </p>
              )}
              {block.prerequisiteBlockTitle && (
                <p className="border-l border-border pl-3 text-amber-700 dark:text-amber-400 font-medium">
                  Prerequisite: <span>{block.prerequisiteBlockTitle}</span>
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-1 font-medium text-foreground">
            <CalendarIcon className="h-3.5 w-3.5 text-muted-foreground" />
            <span>
              {block.startDate || "TBD"} &rarr; {block.endDate || "TBD"}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            <span>{block.calendarDays?.length || 0} days</span>
          </div>

          {block.trainers && block.trainers.length > 0 && (
            <div className="flex items-center gap-1">
              <User className="h-3.5 w-3.5" />
              <span>{block.trainers.map((t) => t.fullName).join(", ")}</span>
            </div>
          )}
        </div>
      </div>

      {/* Days Table inside Block */}
      {expanded && (
        <div className="p-0">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow className="text-xs">
                <TableHead className="w-12 text-center">Day</TableHead>
                <TableHead>Day Name</TableHead>
                <TableHead>From</TableHead>
                <TableHead>To</TableHead>
                <TableHead>Day of Week</TableHead>
                <TableHead>Activities</TableHead>
                <TableHead className="w-12"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {block.calendarDays.map((day) => (
                <DayRowItem key={day.id || day.dayNo} day={day} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function DayRowItem({ day }: { day: CalendarDayResponse }) {
  const [open, setOpen] = useState(false);
  const activities = day.scheduledActivities || [];

  return (
    <>
      <TableRow
        onClick={() => activities.length > 0 && setOpen(!open)}
        className={`text-sm hover:bg-muted/30 transition-colors ${
          activities.length > 0 ? "cursor-pointer" : ""
        } ${day.isOffDay ? "bg-amber-50/30 text-amber-900" : ""}`}
      >
        <TableCell className="text-center font-bold text-muted-foreground">
          {day.dayNo}
        </TableCell>
        <TableCell className="font-semibold text-foreground">
          {day.name}
          {day.isFixedDate && (
            <Badge
              variant="outline"
              className="ml-2 text-[10px] py-0 px-1 border-primary/40 text-primary"
            >
              Fixed Date
            </Badge>
          )}
        </TableCell>
        <TableCell className="text-xs text-muted-foreground">
          {formatDisplayDate(day.date)}
        </TableCell>
        <TableCell className="text-xs text-muted-foreground">
          {formatDisplayDate(day.date)}
        </TableCell>
        <TableCell className="text-xs text-muted-foreground">
          {day.dayOfWeek || "—"}
        </TableCell>
        <TableCell className="text-xs">
          <Badge variant="secondary" className="font-mono text-xs">
            {activities.length} activity{activities.length > 1 ? "s" : ""}
          </Badge>
        </TableCell>
        <TableCell className="text-center">
          {activities.length > 0 && (
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 p-0 text-muted-foreground"
            >
              {open ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </Button>
          )}
        </TableCell>
      </TableRow>

      {/* Expanded Activities List */}
      {open && activities.length > 0 && (
        <TableRow className="bg-muted/20 hover:bg-muted/20">
          <TableCell colSpan={7} className="p-4 pl-12">
            <div className="space-y-2 border-l-2 border-primary/40 pl-4">
              <h5 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Scheduled Activities
              </h5>

              <div className="space-y-2">
                {activities.map((act, idx) => (
                  <div
                    key={act.id || idx}
                    className="p-3 rounded-lg border bg-card text-xs flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-bold text-muted-foreground">
                        #{act.orderNo}
                      </span>
                      <span className="font-semibold text-foreground text-sm">
                        {act.name}
                      </span>
                      {act.contributionType && (
                        <Badge variant="outline" className="text-[10px] py-0">
                          {act.contributionTypeDisplay || act.contributionType}
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-muted-foreground">
                      {act.durationMinutes && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {act.durationMinutes} mins
                        </span>
                      )}

                      {act.fromTime && act.toTime && (
                        <span className="font-medium text-foreground">
                          {act.fromTime.substring(0, 5)} -{" "}
                          {act.toTime.substring(0, 5)}
                        </span>
                      )}

                      {act.picName && (
                        <span className="flex items-center gap-1 text-foreground">
                          <User className="h-3 w-3 text-muted-foreground" />
                          {act.picName}
                        </span>
                      )}

                      {(act.trainingRoomName || act.venue) && (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {act.trainingRoomName || act.venue}
                        </span>
                      )}
                    </div>

                    {act.notes && (
                      <p className="w-full text-muted-foreground italic border-t pt-1.5 mt-1">
                        Notes: {act.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}
