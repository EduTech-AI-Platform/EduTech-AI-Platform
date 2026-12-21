import { useState, useMemo } from "react";
import { Input } from "@/shared/components/ui/input";
import { Button } from "@/shared/components/ui/button";
import type { FieldSchema } from "@/shared/types";

interface DateRangeFilterProps {
  field: FieldSchema;
  value: { from?: string; to?: string } | undefined;
  onChange: (value: { from?: string; to?: string } | undefined) => void;
}

const pad = (n: number) => String(n).padStart(2, "0");

const formatDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const formatDateTimeFull = (d: Date) =>
  `${formatDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

const HOURS = Array.from({ length: 24 }, (_, i) => ({
  value: String(i),
  label: `${pad(i)}:00 - ${pad(i)}:59`,
}));

export function DateRangeFilter({
  field: _field,
  value,
  onChange,
}: DateRangeFilterProps) {
  const [mode, setMode] = useState<"day" | "hour" | "time">("day");

  const [hourDate, setHourDate] = useState(() => {
    if (value?.from && value.from.includes("T")) {
      return value.from.split("T")[0];
    }
    return formatDate(new Date());
  });

  const [selectedHour, setSelectedHour] = useState<string>(() => {
    if (value?.from && value.from.includes("T")) {
      const timePart = value.from.split("T")[1];
      const hourPart = parseInt(timePart.split(":")[0], 10);
      if (!isNaN(hourPart)) return String(hourPart);
    }
    return "";
  });

  const hasValue = Boolean(value?.from || value?.to);

  const handleHourChange = (newDate: string, newHour: string) => {
    setHourDate(newDate);
    setSelectedHour(newHour);
    if (!newDate || newHour === "") {
      onChange(undefined);
      return;
    }
    const h = parseInt(newHour, 10);
    const from = `${newDate}T${pad(h)}:00:00`;
    const to = `${newDate}T${pad(h)}:59:59`;
    onChange({ from, to });
  };

  const handlePreset = (type: "1h" | "24h" | "today") => {
    const now = new Date();
    if (type === "1h") {
      const past = new Date(now.getTime() - 60 * 60 * 1000);
      onChange({ from: formatDateTimeFull(past), to: formatDateTimeFull(now) });
      setMode("time");
    } else if (type === "24h") {
      const past = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      onChange({ from: formatDateTimeFull(past), to: formatDateTimeFull(now) });
      setMode("time");
    } else if (type === "today") {
      const today = formatDate(now);
      onChange({ from: `${today}T00:00:00`, to: `${today}T23:59:59` });
      setMode("day");
    }
  };

  const dayFrom = useMemo(() => {
    if (!value?.from) return "";
    return value.from.includes("T") ? value.from.split("T")[0] : value.from;
  }, [value?.from]);

  const dayTo = useMemo(() => {
    if (!value?.to) return "";
    return value.to.includes("T") ? value.to.split("T")[0] : value.to;
  }, [value?.to]);

  const timeFrom = useMemo(() => {
    if (!value?.from) return "";
    if (value.from.length >= 16) return value.from.substring(0, 16);
    return `${value.from}T00:00`;
  }, [value?.from]);

  const timeTo = useMemo(() => {
    if (!value?.to) return "";
    if (value.to.length >= 16) return value.to.substring(0, 16);
    return `${value.to}T23:59`;
  }, [value?.to]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-1 border-b pb-1.5">
        <div className="flex gap-1">
          <Button
            type="button"
            variant={mode === "day" ? "secondary" : "ghost"}
            size="sm"
            className="h-6 px-2 text-[11px]"
            onClick={() => setMode("day")}
          >
            Day
          </Button>
          <Button
            type="button"
            variant={mode === "hour" ? "secondary" : "ghost"}
            size="sm"
            className="h-6 px-2 text-[11px]"
            onClick={() => setMode("hour")}
          >
            Hour
          </Button>
          <Button
            type="button"
            variant={mode === "time" ? "secondary" : "ghost"}
            size="sm"
            className="h-6 px-2 text-[11px]"
            onClick={() => setMode("time")}
          >
            Time
          </Button>
        </div>
        <div className="flex gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-5 px-1.5 text-[10px]"
            onClick={() => handlePreset("1h")}
          >
            1h
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-5 px-1.5 text-[10px]"
            onClick={() => handlePreset("24h")}
          >
            24h
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-5 px-1.5 text-[10px]"
            onClick={() => handlePreset("today")}
          >
            Today
          </Button>
        </div>
      </div>

      {mode === "day" && (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[10px] text-muted-foreground">From</label>
            <Input
              type="date"
              className="h-8 text-xs"
              value={dayFrom}
              onChange={(e) => {
                const fromVal = e.target.value;
                const newFrom = fromVal ? `${fromVal}T00:00:00` : undefined;
                onChange(newFrom || value?.to ? { ...value, from: newFrom } : undefined);
              }}
            />
          </div>
          <div>
            <label className="text-[10px] text-muted-foreground">To</label>
            <Input
              type="date"
              className="h-8 text-xs"
              value={dayTo}
              onChange={(e) => {
                const toVal = e.target.value;
                const newTo = toVal ? `${toVal}T23:59:59` : undefined;
                onChange(value?.from || newTo ? { ...value, to: newTo } : undefined);
              }}
            />
          </div>
        </div>
      )}

      {mode === "hour" && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-muted-foreground">Date</label>
              <Input
                type="date"
                className="h-8 text-xs"
                value={hourDate}
                onChange={(e) => handleHourChange(e.target.value, selectedHour)}
              />
            </div>
            <div>
              <label className="text-[10px] text-muted-foreground">Hour Slot</label>
              <select
                className="flex h-8 w-full items-center justify-between rounded-md border border-input bg-background px-2 py-1 text-xs shadow-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                value={selectedHour}
                onChange={(e) => handleHourChange(hourDate, e.target.value)}
              >
                <option value="">Select hour...</option>
                {HOURS.map((h) => (
                  <option key={h.value} value={h.value}>
                    {h.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {mode === "time" && (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[10px] text-muted-foreground">From</label>
            <Input
              type="datetime-local"
              className="h-8 text-xs"
              value={timeFrom}
              onChange={(e) => {
                const from = e.target.value ? `${e.target.value}:00` : undefined;
                onChange(from || value?.to ? { ...value, from } : undefined);
              }}
            />
          </div>
          <div>
            <label className="text-[10px] text-muted-foreground">To</label>
            <Input
              type="datetime-local"
              className="h-8 text-xs"
              value={timeTo}
              onChange={(e) => {
                const to = e.target.value ? `${e.target.value}:59` : undefined;
                onChange(value?.from || to ? { ...value, to } : undefined);
              }}
            />
          </div>
        </div>
      )}

      {hasValue && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-6 text-xs w-full text-destructive hover:text-destructive"
          onClick={() => {
            setSelectedHour("");
            onChange(undefined);
          }}
        >
          Clear
        </Button>
      )}
    </div>
  );
}
