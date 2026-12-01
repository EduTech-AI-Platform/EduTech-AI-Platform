import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle,
  Download,
  Eye,
  FileSpreadsheet,
  MoreVertical,
  Sliders,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { Button } from "@/shared/components/ui/button";
import type {
  CalendarActivateRequest,
  CalendarVersionSummaryResponse,
} from "../../types/calendar.types";
import { calendarApi, calendarQueryKeys } from "../../api/calendar.api";
import { CalendarStatusBadge } from "./CalendarStatusBadge";
import { CalendarOverviewModal } from "./CalendarOverviewModal";
import { ActivateCalendarWizardModal } from "./ActivateCalendarWizardModal";

interface Props {
  classId: number;
  classCode: string;
  versions: CalendarVersionSummaryResponse[];
  isLoading?: boolean;
  canManageCalendar?: boolean;
}

export function CalendarVersionTable({
  classId,
  classCode: _classCode,
  versions,
  isLoading = false,
  canManageCalendar = true,
}: Props) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [overviewVersionId, setOverviewVersionId] = useState<number | null>(null);
  const [activatingVersion, setActivatingVersion] = useState<CalendarVersionSummaryResponse | null>(null);

  // Activate mutation
  const activateMutation = useMutation({
    mutationFn: ({
      versionId,
      payload,
    }: {
      versionId: number;
      payload: CalendarActivateRequest;
    }) => calendarApi.activate(versionId, payload),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["class_activity"] });
      toast.success(`Calendar version ${res.version || ""} activated successfully!`);
      setActivatingVersion(null);
      void queryClient.invalidateQueries({ queryKey: calendarQueryKeys.versions(classId) });
      void queryClient.invalidateQueries({ queryKey: ["trainingClasses"] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || "Failed to activate calendar version.");
    },
  });

  // Export handler
  const handleExport = async (versionId: number, type: "standard" | "detailed", name: string) => {
    try {
      toast.loading("Exporting Excel calendar (.xlsx)...", { id: "export" });
      const blob = await calendarApi.exportCalendar(versionId, type);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = type === "detailed" ? `${name}.xlsx` : `${name}_overview.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success("Calendar exported successfully (.xlsx)!", { id: "export" });
    } catch {
      toast.error("Failed to export calendar.", { id: "export" });
    }
  };

  return (
    <>
      <div className="rounded-xl border bg-card overflow-hidden">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead className="w-12 text-center">No</TableHead>
              <TableHead>Calendar Name</TableHead>
              <TableHead>History Change</TableHead>
              <TableHead>Timeline</TableHead>
              <TableHead>Last Modified</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-16 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {versions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                  {isLoading ? "Loading versions..." : "No calendar versions found."}
                </TableCell>
              </TableRow>
            ) : (
              versions.map((ver, idx) => {
                const isDraft = ver.status === "DRAFT";

                return (
                  <TableRow key={ver.id} className="hover:bg-muted/40 transition-colors">
                    <TableCell className="text-center font-medium text-muted-foreground">
                      {idx + 1}
                    </TableCell>

                    <TableCell>
                      <div className="font-semibold text-foreground flex items-center gap-2">
                        <span>{ver.calendarName}</span>
                        <span className="text-xs bg-muted px-1.5 py-0.5 rounded text-muted-foreground font-mono">
                          v{ver.version}
                        </span>
                      </div>
                    </TableCell>

                    <TableCell className="text-sm text-muted-foreground max-w-xs truncate">
                      {ver.historyChange || <span className="italic text-muted-foreground/60">—</span>}
                    </TableCell>

                    <TableCell className="text-xs text-muted-foreground">
                      {ver.startDate && ver.endDate ? (
                        <span>
                          {ver.startDate} &rarr; {ver.endDate}
                        </span>
                      ) : (
                        "—"
                      )}
                    </TableCell>

                    <TableCell className="text-xs text-muted-foreground">
                      {ver.updatedAt ? new Date(ver.updatedAt).toLocaleDateString() : "—"}
                    </TableCell>

                    <TableCell>
                      <CalendarStatusBadge status={ver.status} />
                    </TableCell>

                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreVertical className="h-4 w-4" />
                            <span className="sr-only">Open menu</span>
                          </Button>
                        </DropdownMenuTrigger>

                        <DropdownMenuContent align="end" className="w-48">
                          {/* Common: View Detail */}
                          <DropdownMenuItem
                            onClick={() => navigate(`/classes/${classId}/calendars/${ver.id}`)}
                            className="gap-2 cursor-pointer"
                          >
                            <Eye className="h-4 w-4 text-blue-500" />
                            <span>Detail</span>
                          </DropdownMenuItem>

                          {/* Adjust Schedule */}
                          <DropdownMenuItem
                            onClick={() =>
                              navigate(`/classes/${classId}/calendars/${ver.id}/adjust`)
                            }
                            className="gap-2 cursor-pointer"
                          >
                            <Sliders className="h-4 w-4 text-amber-500" />
                            <span>Adjust</span>
                          </DropdownMenuItem>

                          {/* Overview Gantt */}
                          <DropdownMenuItem
                            onClick={() => setOverviewVersionId(ver.id)}
                            className="gap-2 cursor-pointer"
                          >
                            <TrendingUp className="h-4 w-4 text-purple-500" />
                            <span>Overview</span>
                          </DropdownMenuItem>

                          {/* Activate (only on DRAFT) */}
                          {isDraft && canManageCalendar && (
                            <DropdownMenuItem
                              onClick={() => setActivatingVersion(ver)}
                              className="gap-2 cursor-pointer text-emerald-600 focus:text-emerald-700"
                            >
                              <CheckCircle className="h-4 w-4 text-emerald-600" />
                              <span>Activate</span>
                            </DropdownMenuItem>
                          )}

                          <DropdownMenuSeparator />

                          {/* Export Detailed */}
                          <DropdownMenuItem
                            onClick={() => handleExport(ver.id, "detailed", ver.calendarName)}
                            className="gap-2 cursor-pointer font-medium"
                          >
                            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                            <span>Export Detailed (.xlsx)</span>
                          </DropdownMenuItem>

                          {/* Export Overview */}
                          <DropdownMenuItem
                            onClick={() => handleExport(ver.id, "standard", ver.calendarName)}
                            className="gap-2 cursor-pointer text-muted-foreground"
                          >
                            <Download className="h-4 w-4" />
                            <span>Export Overview (.xlsx)</span>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Modal Overview Gantt Chart */}
      <CalendarOverviewModal
        versionId={overviewVersionId}
        open={overviewVersionId !== null}
        onOpenChange={(open) => !open && setOverviewVersionId(null)}
      />

      {/* Modal Activate Wizard */}
      {activatingVersion && (
        <ActivateCalendarWizardModal
          open={activatingVersion !== null}
          versionId={activatingVersion.id}
          versionName={activatingVersion.calendarName}
          pending={activateMutation.isPending}
          onOpenChange={(open) => !open && setActivatingVersion(null)}
          onConfirm={(payload) =>
            activateMutation.mutate({ versionId: activatingVersion.id, payload })
          }
        />
      )}
    </>
  );
}
