import React from "react";
import { Plus, Trash2, Clock, CalendarDays } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Switch } from "@/shared/components/ui/switch";
import { Label } from "@/shared/components/ui/label";
import { Badge } from "@/shared/components/ui/badge";
import type { DayScheduleState, DaySectionItem } from "../../../types/slot-pattern.types";

interface DayScheduleRowProps {
  dayState: DayScheduleState;
  dayLabel: string;
  onChange: (updated: DayScheduleState) => void;
  disabled?: boolean;
  dayErrors?: string[];
}

export const DayScheduleRow: React.FC<DayScheduleRowProps> = ({
  dayState,
  dayLabel,
  onChange,
  disabled = false,
  dayErrors = [],
}) => {
  const handleToggleActive = (active: boolean) => {
    if (active && dayState.sections.length === 0) {
      // Default initial section when turned on
      onChange({
        ...dayState,
        active: true,
        sections: [
          {
            sectionNo: 1,
            startTime: "08:00",
            endTime: "12:00",
          },
        ],
      });
    } else {
      onChange({
        ...dayState,
        active,
      });
    }
  };

  const handleAddSection = () => {
    const existing = dayState.sections;
    let nextStart = "13:00";
    let nextEnd = "17:00";

    if (existing.length > 0) {
      const last = existing[existing.length - 1];
      if (last.endTime) {
        const [lastHourStr] = last.endTime.split(":");
        const lastHour = parseInt(lastHourStr, 10);
        if (!isNaN(lastHour)) {
          const startH = Math.min(Math.max(lastHour + 1, 8), 22);
          const endH = Math.min(startH + 4, 23);
          nextStart = `${String(startH).padStart(2, "0")}:00`;
          nextEnd = `${String(endH).padStart(2, "0")}:00`;
        }
      }
    }

    const newSections: DaySectionItem[] = [
      ...existing,
      {
        sectionNo: existing.length + 1,
        startTime: nextStart,
        endTime: nextEnd,
      },
    ];

    onChange({
      ...dayState,
      sections: newSections,
    });
  };

  const handleDeleteSection = (indexToRemove: number) => {
    const remaining = dayState.sections.filter((_, idx) => idx !== indexToRemove);
    // Re-index section numbers
    const reindexed = remaining.map((sec, idx) => ({
      ...sec,
      sectionNo: idx + 1,
    }));

    onChange({
      ...dayState,
      sections: reindexed,
    });
  };

  const handleTimeChange = (
    index: number,
    field: "startTime" | "endTime",
    value: string
  ) => {
    const updated = dayState.sections.map((sec, idx) => {
      if (idx !== index) return sec;
      return {
        ...sec,
        [field]: value,
      };
    });

    onChange({
      ...dayState,
      sections: updated,
    });
  };

  return (
    <div
      className={`rounded-lg border p-4 transition-colors ${
        dayState.active ? "bg-card border-border/80 shadow-xs" : "bg-muted/20 border-border/40"
      }`}
    >
      {/* Day Header Row */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-md font-semibold text-xs ${
              dayState.active
                ? "bg-primary/10 text-primary"
                : "bg-muted text-muted-foreground"
            }`}
          >
            <CalendarDays className="h-4 w-4" />
          </div>
          <div>
            <span className="font-semibold text-sm text-foreground">{dayLabel}</span>
            {dayState.active && (
              <Badge variant="outline" className="ml-2 text-[11px] font-normal py-0">
                {dayState.sections.length}{" "}
                {dayState.sections.length === 1 ? "section" : "sections"}
              </Badge>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Switch
            id={`toggle-${dayState.dayOfWeek}`}
            checked={dayState.active}
            disabled={disabled}
            onCheckedChange={handleToggleActive}
          />
          <Label
            htmlFor={`toggle-${dayState.dayOfWeek}`}
            className="text-xs cursor-pointer text-muted-foreground font-medium"
          >
            {dayState.active ? "Active" : "Inactive"}
          </Label>
        </div>
      </div>

      {/* Day Errors */}
      {dayErrors.length > 0 && (
        <div className="mt-2.5 rounded-md bg-destructive/10 p-2 text-xs text-destructive space-y-1">
          {dayErrors.map((err, i) => (
            <p key={i}>• {err}</p>
          ))}
        </div>
      )}

      {/* Sections List */}
      {dayState.active ? (
        <div className="mt-3.5 space-y-2.5 border-t pt-3">
          {dayState.sections.length === 0 ? (
            <div className="flex items-center justify-between text-xs text-muted-foreground py-1">
              <span>No sections defined for {dayLabel}. Click below to add one.</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs gap-1"
                disabled={disabled}
                onClick={handleAddSection}
              >
                <Plus className="h-3 w-3" /> Add Section
              </Button>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                {dayState.sections.map((section, idx) => (
                  <div
                    key={section.id ?? `sec-${idx}`}
                    className="flex flex-wrap items-center gap-2 rounded-md bg-muted/40 p-2 text-xs"
                  >
                    <div className="flex items-center gap-1.5 font-medium text-foreground w-20 shrink-0">
                      <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>Section {idx + 1}</span>
                    </div>

                    <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                      <div className="flex items-center gap-1 flex-1">
                        <span className="text-[11px] text-muted-foreground shrink-0">From</span>
                        <Input
                          type="time"
                          value={section.startTime}
                          disabled={disabled}
                          onChange={(e) =>
                            handleTimeChange(idx, "startTime", e.target.value)
                          }
                          className="h-8 text-xs font-mono bg-background"
                          required
                        />
                      </div>

                      <span className="text-muted-foreground font-medium">&rarr;</span>

                      <div className="flex items-center gap-1 flex-1">
                        <span className="text-[11px] text-muted-foreground shrink-0">To</span>
                        <Input
                          type="time"
                          value={section.endTime}
                          disabled={disabled}
                          onChange={(e) =>
                            handleTimeChange(idx, "endTime", e.target.value)
                          }
                          className="h-8 text-xs font-mono bg-background"
                          required
                        />
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={disabled}
                      onClick={() => handleDeleteSection(idx)}
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
                      title={`Remove Section ${idx + 1}`}
                      aria-label={`Remove Section ${idx + 1}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs gap-1 font-medium"
                  disabled={disabled}
                  onClick={handleAddSection}
                >
                  <Plus className="h-3 w-3" /> Add Section
                </Button>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="mt-2 text-xs text-muted-foreground italic">
          No sections
        </div>
      )}
    </div>
  );
};
