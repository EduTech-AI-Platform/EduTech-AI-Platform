import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Calendar, ChevronDown, Download, FileSpreadsheet, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { calendarApi, calendarQueryKeys } from "../../api/calendar.api";
import { CalendarVersionTable } from "../../components/calendar/CalendarVersionTable";

interface Props {
  classId: number;
  classCode: string;
  canManageCalendar?: boolean;
}

export function TrainingClassCalendarTab({ classId, classCode, canManageCalendar = true }: Props) {
  const queryClient = useQueryClient();

  const { data: versions = [], isLoading, isError, refetch } = useQuery({
    queryKey: calendarQueryKeys.versions(classId),
    queryFn: () => calendarApi.getVersions(classId),
    enabled: Boolean(classId),
  });

  const generateMutation = useMutation({
    mutationFn: () => calendarApi.generateInitial(classId),
    onSuccess: () => {
      toast.success("Initial calendar generated successfully!");
      void queryClient.invalidateQueries({ queryKey: calendarQueryKeys.versions(classId) });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || "Failed to generate initial calendar.");
    },
  });

  const latestActive = versions.find((v) => v.status === "ACTIVE") || versions[0];

  const handleExport = async (type: "standard" | "detailed" = "detailed") => {
    if (!latestActive) return;
    try {
      toast.loading("Exporting Excel calendar (.xlsx)...", { id: "latest" });
      const blob = await calendarApi.exportCalendar(latestActive.id, type);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = type === "detailed" ? `${latestActive.calendarName}.xlsx` : `${latestActive.calendarName}_overview.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success("Calendar exported successfully (.xlsx)!", { id: "latest" });
    } catch {
      toast.error("Failed to export calendar.", { id: "latest" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold flex items-center gap-2 text-foreground">
            <Calendar className="h-4 w-4 text-primary" />
            Class Schedule Versions
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manage, adjust, and activate calendar versions for this class.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {versions.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                  Export Latest (.xlsx)
                  <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleExport("detailed")} className="gap-2 cursor-pointer font-medium">
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                  Detailed Schedule (.xlsx)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport("standard")} className="gap-2 cursor-pointer">
                  <Download className="h-4 w-4 text-muted-foreground" />
                  Overview Schedule (.xlsx)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {versions.length === 0 && canManageCalendar && (
            <Button
              type="button"
              size="sm"
              disabled={generateMutation.isPending}
              onClick={() => generateMutation.mutate()}
              className="gap-2"
            >
              {generateMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Generate Initial Calendar
            </Button>
          )}
        </div>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center p-12 text-muted-foreground gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
          <span>Loading calendars...</span>
        </div>
      )}

      {isError && (
        <div className="p-8 text-center border rounded-xl bg-destructive/5 space-y-3">
          <p className="text-sm text-destructive">Failed to load calendar versions.</p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      )}

      {!isLoading && !isError && (
        <CalendarVersionTable
          classId={classId}
          classCode={classCode}
          versions={versions}
          isLoading={isLoading}
          canManageCalendar={canManageCalendar}
        />
      )}
    </div>
  );
}
