import { ChevronDown } from "lucide-react";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import type { UserOption } from "../../utils/calendar-editor.utils";

interface StaffMultiSelectProps {
  options: UserOption[];
  value: number[];
  placeholder?: string;
  onChange: (ids: number[]) => void;
}

/** Compact multi-select (popover + checkboxes) used for Trainers / Mentors of a block. */
export function StaffMultiSelect({ options, value, placeholder, onChange }: StaffMultiSelectProps) {
  const selected = options.filter((o) => value.includes(o.id));
  const label =
    selected.length === 0
      ? placeholder || "Select..."
      : selected.length <= 2
        ? selected.map((s) => s.name).join(", ")
        : `${selected.length} selected`;

  const toggle = (id: number, checked: boolean) =>
    onChange(checked ? [...value, id] : value.filter((v) => v !== id));

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex h-8 w-48 items-center justify-between gap-2 rounded-md border bg-background px-3 text-xs font-medium shadow-xs hover:bg-muted/40"
        >
          <span className={`truncate ${selected.length ? "" : "text-muted-foreground"}`}>
            {label}
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-60 p-1 max-h-64 overflow-y-auto">
        {options.length === 0 && (
          <p className="p-3 text-xs text-muted-foreground">No staff available.</p>
        )}
        {options.map((o) => (
          <label
            key={o.id}
            className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs hover:bg-muted"
          >
            <Checkbox
              checked={value.includes(o.id)}
              onCheckedChange={(c) => toggle(o.id, Boolean(c))}
            />
            <span className="truncate">{o.name}</span>
          </label>
        ))}
      </PopoverContent>
    </Popover>
  );
}
