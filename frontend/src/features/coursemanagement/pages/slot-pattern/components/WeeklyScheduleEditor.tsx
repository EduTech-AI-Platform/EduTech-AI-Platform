import React from "react";
import {
  WEEKDAYS,
  WEEKDAY_LABELS,
  type DayOfWeek,
  type WeeklyScheduleState,
} from "../../../types/slot-pattern.types";
import { DayScheduleRow } from "./DayScheduleRow";
import { Button } from "@/shared/components/ui/button";

interface WeeklyScheduleEditorProps {
  schedule: WeeklyScheduleState;
  onChange: (schedule: WeeklyScheduleState) => void;
  disabled?: boolean;
  errorsByDay?: Record<DayOfWeek, string[]>;
}

export const WeeklyScheduleEditor: React.FC<WeeklyScheduleEditorProps> = ({
  schedule,
  onChange,
  disabled = false,
  errorsByDay = {} as Record<DayOfWeek, string[]>,
}) => {
  const handleDayChange = (day: DayOfWeek, updated: WeeklyScheduleState[DayOfWeek]) => {
    onChange({
      ...schedule,
      [day]: updated,
    });
  };

  const handleApplyPreset = (preset: "monFriFull" | "monFriMorning" | "clearAll") => {
    const next: WeeklyScheduleState = {} as WeeklyScheduleState;

    if (preset === "clearAll") {
      WEEKDAYS.forEach((d) => {
        next[d] = {
          dayOfWeek: d,
          active: false,
          sections: [],
        };
      });
    } else if (preset === "monFriFull") {
      WEEKDAYS.forEach((d) => {
        const isWeekday = d !== "SATURDAY" && d !== "SUNDAY";
        next[d] = {
          dayOfWeek: d,
          active: isWeekday,
          sections: isWeekday
            ? [
                { sectionNo: 1, startTime: "08:00", endTime: "12:00" },
                { sectionNo: 2, startTime: "13:00", endTime: "17:00" },
              ]
            : [],
        };
      });
    } else if (preset === "monFriMorning") {
      WEEKDAYS.forEach((d) => {
        const isWeekday = d !== "SATURDAY" && d !== "SUNDAY";
        next[d] = {
          dayOfWeek: d,
          active: isWeekday,
          sections: isWeekday
            ? [{ sectionNo: 1, startTime: "08:00", endTime: "12:00" }]
            : [],
        };
      });
    }

    onChange(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Weekly Schedule</h3>
          <p className="text-xs text-muted-foreground">
            Enable active days and configure one or more time sections per day.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground mr-1">Presets:</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            className="h-7 text-xs px-2"
            onClick={() => handleApplyPreset("monFriFull")}
          >
            Mon-Fri (Full Time)
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            className="h-7 text-xs px-2"
            onClick={() => handleApplyPreset("monFriMorning")}
          >
            Mon-Fri (Morning)
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            className="h-7 text-xs px-2 text-muted-foreground hover:text-destructive"
            onClick={() => handleApplyPreset("clearAll")}
          >
            Clear
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        {WEEKDAYS.map((day) => {
          const dayState = schedule[day] ?? {
            dayOfWeek: day,
            active: false,
            sections: [],
          };
          const dayLabel = WEEKDAY_LABELS[day];
          const errors = errorsByDay[day] ?? [];

          return (
            <DayScheduleRow
              key={day}
              dayState={dayState}
              dayLabel={dayLabel}
              onChange={(updated) => handleDayChange(day, updated)}
              disabled={disabled}
              dayErrors={errors}
            />
          );
        })}
      </div>
    </div>
  );
};
