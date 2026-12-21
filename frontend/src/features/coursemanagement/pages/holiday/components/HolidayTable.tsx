import React from "react";
import { Pen, Trash2, CalendarX, Loader2 } from "lucide-react";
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
import type { HolidaySummaryDTO } from "../../../types/holiday.types";
import { formatHolidayDate, getHolidayDayOfWeek } from "../../../api/holiday.api";

interface HolidayTableProps {
  holidays: HolidaySummaryDTO[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onEdit: (holiday: HolidaySummaryDTO) => void;
  onDelete: (holiday: HolidaySummaryDTO) => void;
}

export const HolidayTable: React.FC<HolidayTableProps> = ({
  holidays,
  isLoading,
  isError,
  onRetry,
  onEdit,
  onDelete,
}) => {
  return (
    <div className="rounded-xl border bg-card shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <Table className="min-w-[850px]">
          <TableHeader className="bg-muted/40 border-b">
            <TableRow className="text-xs">
              <TableHead className="min-w-[220px] font-bold text-foreground py-3">Holiday Name</TableHead>
              <TableHead className="w-[130px] font-bold text-foreground py-3">Date</TableHead>
              <TableHead className="w-[130px] font-bold text-foreground py-3">Day</TableHead>
              <TableHead className="min-w-[200px] font-bold text-foreground py-3">Description / Scope</TableHead>
              <TableHead className="w-[100px] font-bold text-foreground text-center py-3">Status</TableHead>
              <TableHead className="w-[100px] font-bold text-foreground text-right pr-4 py-3">Actions</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="h-44 text-center text-muted-foreground">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                    <span className="text-xs font-medium">Loading holidays...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={6} className="h-44 text-center text-destructive">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <p className="text-xs font-medium">Failed to load holidays.</p>
                    <Button variant="outline" size="sm" onClick={onRetry} className="h-8 text-xs">
                      Try Again
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : holidays.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-44 text-center text-muted-foreground">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <CalendarX className="h-8 w-8 opacity-40 text-muted-foreground" />
                    <p className="text-xs font-semibold text-foreground">No holidays found</p>
                    <p className="text-[11px] text-muted-foreground">
                      No holiday matches the selected year or search criteria.
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              holidays.map((item) => {
                const dayOfWeek = getHolidayDayOfWeek(item.date);
                const formattedDate = formatHolidayDate(item.date);

                return (
                  <TableRow key={item.id} className="hover:bg-muted/30 transition-colors">
                    {/* Holiday Name */}
                    <TableCell className="py-3 font-semibold text-sm text-foreground">
                      {item.name}
                    </TableCell>

                    {/* Date */}
                    <TableCell className="py-3 font-mono text-xs text-foreground font-medium whitespace-nowrap">
                      {formattedDate}
                    </TableCell>

                    {/* Day of Week */}
                    <TableCell className="py-3 text-xs text-muted-foreground font-medium">
                      {dayOfWeek}
                    </TableCell>

                    {/* Description / Scope */}
                    <TableCell className="py-3 text-xs text-muted-foreground">
                      {item.academyBrandCode ? (
                        <div className="flex items-center gap-1.5">
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 font-mono">
                            {item.academyBrandCode}
                          </Badge>
                          <span className="truncate max-w-[220px]" title={item.academyBrandName ?? ""}>
                            {item.academyBrandName}
                          </span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground italic">
                          System-wide (All campuses)
                        </span>
                      )}
                    </TableCell>

                    {/* Status */}
                    <TableCell className="py-3 text-center">
                      <Badge
                        variant="outline"
                        className={`text-[11px] font-normal px-2 py-0.5 border ${
                          item.isActive !== false
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800"
                            : "bg-muted text-muted-foreground border-border"
                        }`}
                      >
                        {item.isActive !== false ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>

                    {/* Actions */}
                    <TableCell className="py-3 text-right pr-4">
                      <div className="flex items-center justify-end gap-1">
                        <PermissionGate permission="HOLIDAY_UPDATE">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                            onClick={() => onEdit(item)}
                            title="Edit holiday"
                            aria-label={`Edit ${item.name}`}
                          >
                            <Pen className="h-3.5 w-3.5" />
                          </Button>
                        </PermissionGate>

                        <PermissionGate permission="HOLIDAY_DELETE">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            onClick={() => onDelete(item)}
                            title="Delete holiday"
                            aria-label={`Delete ${item.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
