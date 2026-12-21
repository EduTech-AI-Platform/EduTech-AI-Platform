import React from "react";
import { Eye, Pen, Trash2, Calendar, Loader2 } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { PermissionGate } from "@/shared/components/PermissionGate";
import {
  WEEKDAYS,
  WEEKDAY_SHORT_LABELS,
  type SlotPatternDetailDTO,
} from "../../../types/slot-pattern.types";
import { formatTimeForUi } from "../../../api/slot-pattern.api";

interface SlotPatternTableProps {
  patterns: SlotPatternDetailDTO[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onView: (pattern: SlotPatternDetailDTO) => void;
  onEdit: (pattern: SlotPatternDetailDTO) => void;
  onDelete: (pattern: SlotPatternDetailDTO) => void;
}

export const SlotPatternTable: React.FC<SlotPatternTableProps> = ({
  patterns,
  isLoading,
  isError,
  onRetry,
  onView,
  onEdit,
  onDelete,
}) => {
  return (
    <div className="rounded-xl border bg-card shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <Table className="min-w-[1000px]">
          <TableHeader className="bg-muted/50 border-b">
            <TableRow className="text-xs">
              <TableHead className="min-w-[180px] font-bold text-foreground">Pattern</TableHead>
              {WEEKDAYS.map((day) => (
                <TableHead key={day} className="min-w-[110px] text-center font-bold text-foreground">
                  {WEEKDAY_SHORT_LABELS[day]}
                </TableHead>
              ))}
              <TableHead className="w-[110px] text-right font-bold text-foreground pr-4">Action</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={9} className="h-44 text-center text-muted-foreground">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                    <span className="text-xs font-medium">Loading slot patterns...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={9} className="h-44 text-center text-destructive">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <p className="text-xs font-medium">Failed to load slot patterns.</p>
                    <Button variant="outline" size="sm" onClick={onRetry} className="h-8 text-xs">
                      Try Again
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : patterns.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="h-44 text-center text-muted-foreground">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Calendar className="h-8 w-8 opacity-40" />
                    <p className="text-xs font-medium">No slot patterns found.</p>
                    <p className="text-[11px] text-muted-foreground">
                      Click "+ Create Slot Pattern" above to add your first weekly schedule template.
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              patterns.map((pattern) => {
                // Group sections by weekday
                const sectionsByDay = new Map<string, typeof pattern.slotSections>();
                for (const sec of pattern.slotSections || []) {
                  const list = sectionsByDay.get(sec.dayOfWeek) || [];
                  list.push(sec);
                  sectionsByDay.set(sec.dayOfWeek, list);
                }

                return (
                  <TableRow key={pattern.id} className="hover:bg-muted/30 transition-colors">
                    {/* Pattern Column */}
                    <TableCell className="align-top py-3">
                      <div className="space-y-1">
                        <div className="font-semibold text-sm text-foreground hover:text-primary transition-colors">
                          {pattern.name}
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {pattern.code}
                        </div>

                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {pattern.academyBrandCode && (
                            <Badge variant="outline" className="text-[10px] px-1 py-0 font-mono">
                              {pattern.academyBrandCode}
                            </Badge>
                          )}
                          {pattern.departmentCode && (
                            <Badge variant="secondary" className="text-[10px] px-1 py-0 font-mono">
                              {pattern.departmentCode}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </TableCell>

                    {/* Weekday Columns (Mon -> Sun) */}
                    {WEEKDAYS.map((day) => {
                      const daySections = [...(sectionsByDay.get(day) || [])].sort((a, b) =>
                        a.startTime.localeCompare(b.startTime)
                      );

                      return (
                        <TableCell key={day} className="text-center align-top py-3 px-2">
                          {daySections.length === 0 ? (
                            <span className="text-muted-foreground/60 font-mono text-xs select-none">
                              -
                            </span>
                          ) : (
                            <div className="flex flex-col items-center gap-1">
                              {daySections.map((sec, idx) => (
                                <span
                                  key={sec.id ?? idx}
                                  className="inline-block px-1.5 py-0.5 rounded text-[11px] font-mono bg-primary/5 text-primary border border-primary/15 whitespace-nowrap font-medium"
                                  title={`Section ${sec.sectionNo || idx + 1}: ${formatTimeForUi(sec.startTime)} - ${formatTimeForUi(sec.endTime)}`}
                                >
                                  {formatTimeForUi(sec.startTime)} - {formatTimeForUi(sec.endTime)}
                                </span>
                              ))}
                            </div>
                          )}
                        </TableCell>
                      );
                    })}

                    {/* Action Column */}
                    <TableCell className="text-right align-top py-3 pr-4">
                      <div className="flex items-center justify-end gap-1">
                        {/* View Action */}
                        <PermissionGate permission="SLOT_PATTERN_READ">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                            onClick={() => onView(pattern)}
                            title="View pattern detail"
                            aria-label="View pattern detail"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </PermissionGate>

                        {/* Edit Action */}
                        <PermissionGate permission="SLOT_PATTERN_UPDATE">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                            onClick={() => onEdit(pattern)}
                            title="Edit pattern"
                            aria-label="Edit pattern"
                          >
                            <Pen className="h-4 w-4" />
                          </Button>
                        </PermissionGate>

                        {/* Delete Action */}
                        <PermissionGate permission="SLOT_PATTERN_DELETE">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            onClick={() => onDelete(pattern)}
                            title="Delete pattern"
                            aria-label="Delete pattern"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </PermissionGate>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};
