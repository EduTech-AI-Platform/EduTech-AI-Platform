import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ArrowRightLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileSpreadsheet,
  GraduationCap,
  Loader2,
  Pen,
  Search,
  Upload,
} from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { toast } from "sonner";
import { ImportResultModal } from "@/shared/components/datatable/dataio/ImportResultModal";
import type { ImportResult } from "@/shared/types";

import { Input } from "@/shared/components/ui/input";
import { enrollmentApi, enrollmentQueryKeys } from "../api/enrollment.api";
import { trainingClassApi } from "../api/training-class.api";
import { getEnrollmentErrorMessage } from "../utils/enrollment-error.utils";
import { EditEnrollmentStatusModal } from "./EditEnrollmentStatusModal";
import { TransferClassModal } from "./TransferClassModal";
import type { ClassStatus } from "../types/training-class.types";
import type {
  ClassTraineeRosterDTO,
  EnrollmentStatus,
} from "../types/enrollment.types";

interface ClassTraineeRosterTabProps {
  classId: number;
  classCode: string;
  classStatus: ClassStatus;
  plannedCapacity?: number | null;
  canManageTrainees?: boolean;
}

const statusConfig: Record<
  EnrollmentStatus,
  { label: string; className: string }
> = {
  ACTIVE: {
    label: "Active",
    className:
      "bg-[#e6f9ed] text-[#16a34a] dark:bg-emerald-950/50 dark:text-[#4ade80] border-transparent",
  },
  ENROLLED: {
    label: "Enrolled",
    className:
      "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border-transparent",
  },
  DEFERRED: {
    label: "Deferred",
    className:
      "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border-transparent",
  },
  DROPPED_OUT: {
    label: "Dropped Out",
    className:
      "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border-transparent",
  },
  PASSED: {
    label: "Passed",
    className:
      "bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300 border-transparent",
  },
  FAILED: {
    label: "Failed",
    className:
      "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300 border-transparent",
  },
  REJECTED: {
    label: "Rejected",
    className:
      "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border-transparent",
  },
  TRANSFERRED: {
    label: "Transferred",
    className:
      "bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300 border-transparent",
  },
};

export function ClassTraineeRosterTab({
  classId,
  classCode,
  classStatus,
  canManageTrainees = true,
}: ClassTraineeRosterTabProps) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [pageSize] = useState(10);
  const [search, setSearch] = useState("");

  const [selectedEnrollmentForEdit, setSelectedEnrollmentForEdit] =
    useState<ClassTraineeRosterDTO | null>(null);
  const [isEditStatusModalOpen, setIsEditStatusModalOpen] = useState(false);
  const [selectedEnrollmentForTransfer, setSelectedEnrollmentForTransfer] =
    useState<ClassTraineeRosterDTO | null>(null);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importLoading, setImportLoading] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [templateLoading, setTemplateLoading] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [isResultModalOpen, setIsResultModalOpen] = useState(false);

  const isClassClosed =
    classStatus === "COMPLETED" || classStatus === "CANCELLED";

  const handleExport = async () => {
    try {
      setExportLoading(true);
      await trainingClassApi.exportTrainees(classId, classCode);
      toast.success("Trainee roster exported successfully.");
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to export roster");
    } finally {
      setExportLoading(false);
    }
  };

  const handleTemplateDownload = async () => {
    try {
      setTemplateLoading(true);
      await trainingClassApi.downloadTraineeTemplate();
      toast.success("Trainee template downloaded.");
    } catch (_err: any) {
      toast.error("Failed to download template");
    } finally {
      setTemplateLoading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setImportLoading(true);
      const result = await trainingClassApi.importTrainees(classId, file);
      void refetch();
      void queryClient.invalidateQueries({
        queryKey: enrollmentQueryKeys.roster(classId),
      });
      void queryClient.invalidateQueries({ queryKey: ["class_activity"] });

      if (result.failureCount === 0) {
        toast.success(
          `Successfully enrolled ${result.successCount} trainee${result.successCount === 1 ? "" : "s"} into class.`,
        );
      } else {
        setImportResult(result);
        setIsResultModalOpen(true);
        if (result.successCount > 0) {
          toast.warning(
            `Enrolled ${result.successCount} trainees, but ${result.failureCount} rows failed.`,
          );
        }
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to import trainees");
    } finally {
      setImportLoading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: enrollmentQueryKeys.roster(classId, { page, pageSize, search }),
    queryFn: () =>
      enrollmentApi.getRoster({
        trainingClassId: classId,
        search: search.trim() || undefined,
        page,
        size: pageSize,
        sort: "enrolledDate,asc",
      }),
    enabled: !!classId && classId > 0,
  });

  const rosterList: ClassTraineeRosterDTO[] = data?.content || [];
  const totalElements = data?.totalElements ?? 0;
  const totalPages = data?.totalPages ?? 1;

  return (
    <div className="space-y-4">
      {/* Top Bar: Search on left, Actions (Template, Import, Export, Topic Marks) on right */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search trainees"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            className="pl-9 h-10 rounded-md border-input bg-background text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept=".xlsx,.csv"
            onChange={handleFileChange}
          />

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-2 h-10"
            disabled={true}
            onClick={handleTemplateDownload}
          >
            {templateLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            ) : (
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            )}
            <span>Template</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-2 h-10"
            disabled={importLoading || isClassClosed}
            onClick={() => fileInputRef.current?.click()}
          >
            {importLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            ) : (
              <Upload className="h-4 w-4 text-blue-600" />
            )}
            <span>Import</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-2 h-10"
            disabled={exportLoading}
            onClick={handleExport}
          >
            {exportLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            ) : (
              <Download className="h-4 w-4 text-purple-600" />
            )}
            <span>Export</span>
          </Button>

          <Button type="button" variant="outline" asChild className="h-10">
            <Link to={`/classes/${classId}/detail?tab=marks`} className="gap-2">
              <GraduationCap className="h-4 w-4 text-orange-600" />
              <span>Topic Marks</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Trainee Table */}
      <div className="overflow-x-auto rounded-lg border border-border/80 bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-muted/40 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <tr>
              <th className="w-12 px-4 py-3 font-semibold">#</th>
              <th className="px-4 py-3 font-semibold">Trainee Code</th>
              <th className="px-4 py-3 font-semibold">Full Name</th>
              <th className="px-4 py-3 font-semibold">Email</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="w-28 px-4 py-3 text-center font-semibold">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {isLoading ? (
              <tr>
                <td
                  colSpan={6}
                  className="p-8 text-center text-muted-foreground"
                >
                  <div className="flex items-center justify-center gap-2">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>Loading trainees...</span>
                  </div>
                </td>
              </tr>
            ) : isError ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-destructive">
                  {error ? getEnrollmentErrorMessage(error, "Failed to load trainee list.") : "Failed to load trainee list."}{" "}
                  <Button
                    variant="link"
                    size="sm"
                    onClick={() => void refetch()}
                  >
                    Retry
                  </Button>
                </td>
              </tr>
            ) : rosterList.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="p-8 text-center text-muted-foreground"
                >
                  No trainees found in this class.
                </td>
              </tr>
            ) : (
              rosterList.map((row, idx) => {
                const cfg = statusConfig[row.status] || {
                  label: row.status,
                  className: "bg-muted text-muted-foreground",
                };

                return (
                  <tr
                    key={row.id}
                    className="transition-colors hover:bg-muted/20"
                  >
                    <td className="w-12 px-4 py-3 text-sm text-muted-foreground">
                      {page * pageSize + idx + 1}
                    </td>
                    <td className="px-4 py-3 font-mono text-sm font-semibold">
                      <Link
                        to={`/trainees/${row.traineeId}`}
                        className="text-violet-600 hover:underline dark:text-violet-400"
                      >
                        {row.traineeCode || "—"}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-medium text-foreground">
                      {row.fullName || "—"}
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {row.personalEmail || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant="outline"
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${cfg.className}`}
                      >
                        {cfg.label}
                      </Badge>
                    </td>
                    <td className="w-28 px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          asChild
                          className="h-8 w-8 text-muted-foreground hover:text-foreground cursor-pointer"
                          title="View Detail"
                        >
                          <Link to={`/trainees/${row.traineeId}`}>
                            <Eye className="h-4 w-4" />
                            <span className="sr-only">View detail</span>
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-foreground cursor-pointer"
                          title="Edit Enrollment"
                          disabled={isClassClosed || !canManageTrainees}
                          onClick={() => {
                            setSelectedEnrollmentForEdit(row);
                            setIsEditStatusModalOpen(true);
                          }}
                        >
                          <Pen className="h-4 w-4" />
                          <span className="sr-only">Edit enrollment</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-foreground cursor-pointer"
                          title="Transfer Class"
                          disabled={
                            isClassClosed || row.status === "TRANSFERRED"
                          }
                          onClick={() => {
                            setSelectedEnrollmentForTransfer(row);
                            setIsTransferModalOpen(true);
                          }}
                        >
                          <ArrowRightLeft className="h-4 w-4" />
                          <span className="sr-only">Transfer class</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination bar */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-2 text-xs text-muted-foreground">
          <span>
            Showing {totalElements === 0 ? 0 : page * pageSize + 1} -{" "}
            {Math.min((page + 1) * pageSize, totalElements)} of {totalElements}{" "}
            trainees
          </span>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="h-8 w-8 p-0"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="px-2">
              Page {page + 1} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages - 1}
              onClick={() => setPage((p) => p + 1)}
              className="h-8 w-8 p-0"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Edit Enrollment Status Modal */}
      <EditEnrollmentStatusModal
        open={isEditStatusModalOpen}
        onOpenChange={setIsEditStatusModalOpen}
        enrollment={selectedEnrollmentForEdit}
        onSuccess={() => {
          void queryClient.invalidateQueries({ queryKey: ["class_activity"] });
          void queryClient.invalidateQueries({
            queryKey: enrollmentQueryKeys.roster(classId),
          });
        }}
      />

      {/* Transfer Class Modal */}
      <TransferClassModal
        open={isTransferModalOpen}
        onOpenChange={setIsTransferModalOpen}
        currentClassId={classId}
        currentClassCode={classCode}
        enrollment={selectedEnrollmentForTransfer}
        onSuccess={() => {
          void queryClient.invalidateQueries({ queryKey: ["class_activity"] });
          void queryClient.invalidateQueries({
            queryKey: enrollmentQueryKeys.roster(classId),
          });
        }}
      />

      {/* Import Result Modal */}
      <ImportResultModal
        open={isResultModalOpen}
        onOpenChange={setIsResultModalOpen}
        result={importResult}
      />
    </div>
  );
}
