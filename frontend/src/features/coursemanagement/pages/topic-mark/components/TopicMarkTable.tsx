import { useMemo } from "react";
import { Badge } from "@/shared/components/ui/badge";
import { AlertTriangle, Search, Pencil, Eye } from "lucide-react";
import type {
  AssessmentColumnDTO,
  TraineeMarkRowDTO,
} from "../../../types/topic-mark.types";

interface TopicMarkTableProps {
  columns: AssessmentColumnDTO[];
  rows: TraineeMarkRowDTO[];
  passingScore?: number;
  isLoading: boolean;
  searchQuery: string;
  statusFilter: string;
  canEditMarks?: boolean;
  onOpenColumnModal?: (column: AssessmentColumnDTO) => void;
}

export function TopicMarkTable({
  columns,
  rows,
  passingScore = 6.0,
  isLoading,
  searchQuery,
  statusFilter,
  canEditMarks = false,
  onOpenColumnModal,
}: TopicMarkTableProps) {
  // Filter rows by query and status
  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      // Status filter
      if (statusFilter !== "ALL") {
        const rowStatus = (r.enrollmentStatus || r.status || "").toUpperCase();
        if (rowStatus !== statusFilter) {
          return false;
        }
      }
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = r.fullName?.toLowerCase().includes(q);
        const matchAccount = r.fptAccount?.toLowerCase().includes(q);
        const matchEmail = r.personalEmail?.toLowerCase().includes(q);
        if (!matchName && !matchAccount && !matchEmail) return false;
      }
      return true;
    });
  }, [rows, searchQuery, statusFilter]);

  const getStatusBadge = (status: string, editable?: boolean) => {
    switch (status?.toUpperCase()) {
      case "ACTIVE":
        return (
          <Badge
            variant="outline"
            className="text-[11px] font-medium bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800"
          >
            Active
          </Badge>
        );
      case "PASSED":
        return (
          <Badge
            variant="outline"
            className="text-[11px] font-medium bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800"
          >
            Passed
          </Badge>
        );
      case "DROP_OUT":
      case "DROPPED_OUT":
      case "DROPOUT":
        return (
          <Badge
            variant="outline"
            className="text-[11px] font-medium bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800"
          >
            Dropped Out
          </Badge>
        );
      case "TRANSFERRED":
        return (
          <Badge
            variant="outline"
            className="text-[11px] font-medium bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800"
          >
            Transferred
          </Badge>
        );
      default:
        return (
          <Badge variant={editable === false ? "secondary" : "outline"} className="text-[11px]">
            {status || "Active"}
          </Badge>
        );
    }
  };

  if (isLoading) {
    return (
      <div className="w-full bg-card rounded-xl border p-6 shadow-xs">
        <div className="space-y-3 animate-pulse">
          <div className="h-9 bg-muted rounded-lg w-full" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-10 bg-muted/50 rounded-lg w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-3">
      {/* Legend bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border bg-card">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold mr-1 text-muted-foreground uppercase tracking-wider">
            Legend:
          </span>
          <Badge
            variant="outline"
            className="bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 gap-1 text-xs font-semibold"
          >
            <AlertTriangle className="h-3 w-3" /> Topic GPA Failure (&lt; {passingScore.toFixed(1)})
          </Badge>
          <Badge
            variant="outline"
            className="bg-muted/50 text-muted-foreground border-muted text-xs font-medium"
          >
            - : Missing mark / Incomplete
          </Badge>
        </div>

        <div className="text-xs text-muted-foreground flex items-center gap-1.5">
          <span>Click {canEditMarks ? "✎" : "👁"} on column headers to view / input component scores</span>
        </div>
      </div>

      {/* Table Container with sticky header & 3 sticky columns */}
      <div className="rounded-xl border bg-card shadow-xs overflow-hidden">
        <div className="overflow-auto max-h-[calc(100vh-320px)] min-h-[300px]">
          <table className="w-full border-separate border-spacing-0 text-sm text-left">
            <thead>
              <tr className="bg-muted">
                {/* Sticky Column 0: No (#) */}
                <th className="sticky left-0 top-0 z-30 bg-muted px-2.5 py-2.5 font-semibold text-xs text-muted-foreground uppercase w-[48px] min-w-[48px] max-w-[48px] border-b border-r text-center">
                  #
                </th>

                {/* Sticky Column 1: Trainee */}
                <th className="sticky left-[48px] top-0 z-30 bg-muted px-3 py-2.5 font-semibold text-xs text-muted-foreground uppercase w-[220px] min-w-[220px] max-w-[220px] border-b border-r">
                  Trainee
                </th>

                {/* Sticky Column 2: Status */}
                <th className="sticky left-[268px] top-0 z-30 bg-muted px-3 py-2.5 font-semibold text-xs text-muted-foreground uppercase w-[110px] min-w-[110px] max-w-[110px] border-b border-r shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] text-center">
                  Status
                </th>

                {/* Dynamic Assessment Component Columns */}
                {columns.map((col) => (
                  <th
                    key={col.typeCode}
                    className="sticky top-0 z-20 bg-muted py-2.5 px-3 text-center font-semibold text-xs text-muted-foreground border-b border-r whitespace-nowrap min-w-[130px]"
                  >
                    <div className="flex items-center justify-center gap-1.5">
                      <span>{col.typeName} ({col.weightPercent}%)</span>
                      <button
                        type="button"
                        onClick={() => onOpenColumnModal?.(col)}
                        className="p-1 rounded hover:bg-muted-foreground/20 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        title={canEditMarks ? `Edit ${col.typeName} marks` : `View ${col.typeName} marks`}
                      >
                        {canEditMarks ? (
                          <Pencil className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                        ) : (
                          <Eye className="w-3.5 h-3.5 text-slate-500" />
                        )}
                      </button>
                    </div>
                  </th>
                ))}

                {/* Total Topic GPA */}
                <th className="sticky top-0 z-20 bg-muted py-2.5 px-3 text-center font-semibold text-xs text-muted-foreground border-b border-r whitespace-nowrap min-w-[120px]">
                  Total Topic GPA
                </th>

                {/* Status/Outcome */}
                <th className="sticky top-0 z-20 bg-muted py-2.5 px-3 text-center font-semibold text-xs text-muted-foreground border-b border-r whitespace-nowrap min-w-[90px]">
                  Result
                </th>

                {/* Final Practice Comment */}
                <th className="sticky top-0 z-20 bg-muted py-2.5 px-3 text-left font-semibold text-xs text-muted-foreground border-b whitespace-nowrap min-w-[160px]">
                  Comment
                </th>
              </tr>
            </thead>

            <tbody className="bg-card">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + 6}
                    className="py-12 text-center text-muted-foreground"
                  >
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Search className="w-6 h-6 stroke-1 text-muted-foreground/60" />
                      <p className="font-medium text-xs">No trainees found matching current criteria</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => {
                  const isFail = row.passed === false && row.totalTopicGpa !== null;
                  const rowBg = isFail
                    ? "bg-rose-50/60 dark:bg-rose-950/20 hover:bg-rose-100/50 dark:hover:bg-rose-950/40"
                    : "hover:bg-muted/40";
                  const stickyCellBg = isFail
                    ? "bg-rose-50/90 dark:bg-rose-950/80"
                    : "bg-card";

                  return (
                    <tr key={row.enrollmentId || row.traineeId} className={`transition-colors ${rowBg}`}>
                      {/* Sticky 0: No */}
                      <td
                        className={`sticky left-0 z-10 px-2.5 py-2.5 text-center font-mono text-xs border-b border-r text-muted-foreground ${stickyCellBg}`}
                      >
                        {idx + 1}
                      </td>

                      {/* Sticky 1: Trainee */}
                      <td
                        className={`sticky left-[48px] z-10 px-3 py-2.5 border-b border-r max-w-[220px] ${stickyCellBg}`}
                      >
                        <div className="font-medium text-xs text-foreground truncate">
                          {row.fullName}
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground truncate">
                          {row.fptAccount || row.personalEmail || "-"}
                        </div>
                      </td>

                      {/* Sticky 2: Status */}
                      <td
                        className={`sticky left-[268px] z-10 px-3 py-2.5 border-b border-r shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] text-center ${stickyCellBg}`}
                      >
                        {getStatusBadge(row.enrollmentStatus || row.status, row.editable)}
                      </td>

                      {/* Dynamic Assessment Component Columns */}
                      {columns.map((col) => {
                        const avg = row.groupAverages?.[col.typeCode];
                        const hasAvg = avg !== null && avg !== undefined;

                        return (
                          <td
                            key={col.typeCode}
                            className="py-2.5 px-3 text-center border-b border-r font-mono text-xs"
                          >
                            {hasAvg ? (
                              <span className="font-semibold text-foreground">
                                {Number(avg).toFixed(2)}
                              </span>
                            ) : (
                              <span className="text-muted-foreground/40">-</span>
                            )}
                          </td>
                        );
                      })}

                      {/* Total Topic GPA */}
                      <td
                        className={`py-2.5 px-3 text-center border-b border-r font-mono text-xs ${
                          isFail
                            ? "text-rose-600 dark:text-rose-400 font-bold"
                            : "text-foreground font-semibold"
                        }`}
                      >
                        {row.totalTopicGpa !== null && row.totalTopicGpa !== undefined ? (
                          <span className="inline-flex items-center gap-1">
                            {Number(row.totalTopicGpa).toFixed(2)}
                            {isFail && (
                              <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                            )}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/40">-</span>
                        )}
                      </td>

                      {/* Result */}
                      <td className="py-2.5 px-3 text-center border-b border-r text-xs">
                        {row.totalTopicGpa !== null ? (
                          row.passed ? (
                            <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400">
                              Passed
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400">
                              Failed
                            </Badge>
                          )
                        ) : (
                          <span className="text-muted-foreground/40 text-[11px]">-</span>
                        )}
                      </td>

                      {/* Final Practice Comment */}
                      <td className="py-2.5 px-3 text-left border-b text-xs text-muted-foreground truncate max-w-[160px]">
                        {row.finalPracticeComment || "-"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
