import React from "react";
import { CalendarDays, Clock, Building2, MapPin, CheckCircle2, XCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import {
  WEEKDAYS,
  WEEKDAY_LABELS,
  type SlotPatternDetailDTO,
} from "../../../types/slot-pattern.types";
import { formatTimeForUi } from "../../../api/slot-pattern.api";

interface SlotPatternDetailModalProps {
  open: boolean;
  onClose: () => void;
  pattern: SlotPatternDetailDTO | null;
  onEdit?: () => void;
}

export const SlotPatternDetailModal: React.FC<SlotPatternDetailModalProps> = ({
  open,
  onClose,
  pattern,
  onEdit,
}) => {
  if (!pattern) return null;

  const sectionsByDay = new Map<string, SlotPatternDetailDTO["slotSections"]>();
  for (const s of pattern.slotSections || []) {
    const list = sectionsByDay.get(s.dayOfWeek) || [];
    list.push(s);
    sectionsByDay.set(s.dayOfWeek, list);
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col p-0 gap-0 overflow-hidden">
        <DialogHeader className="p-6 border-b bg-muted/20">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <CalendarDays className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-foreground">
                  {pattern.name}
                </DialogTitle>
                <DialogDescription className="text-xs font-mono text-muted-foreground mt-0.5">
                  Code: {pattern.code}
                </DialogDescription>
              </div>
            </div>

            <Badge
              variant={pattern.isActive !== false ? "outline" : "secondary"}
              className={`text-xs gap-1 ${
                pattern.isActive !== false
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {pattern.isActive !== false ? (
                <>
                  <CheckCircle2 className="h-3 w-3 text-emerald-600" /> Active
                </>
              ) : (
                <>
                  <XCircle className="h-3 w-3 text-muted-foreground" /> Inactive
                </>
              )}
            </Badge>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Metadata Card */}
          <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/10 p-3.5 text-xs">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Building2 className="h-4 w-4 text-primary" />
              <span>Academy Brand:</span>
              <span className="font-semibold text-foreground">
                {pattern.academyBrandName || pattern.academyBrandCode || "System-wide"}
              </span>
            </div>

            <div className="flex items-center gap-2 text-muted-foreground">
              <MapPin className="h-4 w-4 text-primary" />
              <span>Department / Site:</span>
              <span className="font-semibold text-foreground">
                {pattern.departmentName || pattern.departmentCode || "All Departments"}
              </span>
            </div>
          </div>

          {/* Schedule Breakdown */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Weekly Schedule Breakdown
            </h4>

            <div className="divide-y rounded-lg border overflow-hidden bg-card text-xs">
              {WEEKDAYS.map((day) => {
                const daySections = [...(sectionsByDay.get(day) || [])].sort((a, b) =>
                  a.startTime.localeCompare(b.startTime)
                );
                const hasSections = daySections.length > 0;

                return (
                  <div
                    key={day}
                    className={`flex items-start justify-between p-3 transition-colors ${
                      hasSections ? "bg-card" : "bg-muted/15"
                    }`}
                  >
                    <div className="flex items-center gap-2 w-28 shrink-0">
                      <span
                        className={`font-semibold ${
                          hasSections ? "text-foreground" : "text-muted-foreground"
                        }`}
                      >
                        {WEEKDAY_LABELS[day]}
                      </span>
                    </div>

                    <div className="flex-1 flex flex-wrap gap-2 justify-end">
                      {hasSections ? (
                        daySections.map((sec, idx) => (
                          <div
                            key={sec.id ?? idx}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary/10 text-primary border border-primary/20 font-mono text-xs font-medium"
                          >
                            <Clock className="h-3 w-3 opacity-70" />
                            <span>
                              {formatTimeForUi(sec.startTime)} - {formatTimeForUi(sec.endTime)}
                            </span>
                            {sec.durationMinutes && (
                              <span className="text-[10px] text-muted-foreground font-sans">
                                ({sec.durationMinutes}m)
                              </span>
                            )}
                          </div>
                        ))
                      ) : (
                        <span className="text-muted-foreground italic text-xs">
                          No sections scheduled
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <DialogFooter className="p-4 border-t bg-muted/10 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="text-xs h-9"
          >
            Close
          </Button>
          {onEdit && (
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onClose();
                onEdit();
              }}
              className="text-xs h-9"
            >
              Edit Pattern
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
