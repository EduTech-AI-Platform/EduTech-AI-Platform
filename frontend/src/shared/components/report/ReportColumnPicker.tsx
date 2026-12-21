import { useState } from "react";
import { Button } from "@/shared/components/ui/button";
import type { ReportColumn } from "./types";

export function ReportColumnPicker({ idPrefix, columns, excludedFields, onChange, disabled = false }: {
  idPrefix: string;
  columns: readonly ReportColumn[];
  excludedFields: string[];
  onChange: (excludedFields: string[]) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const excluded = new Set(excludedFields);
  const selectedCount = columns.filter(column => !excluded.has(column.key)).length;

  const toggle = (key: string, checked: boolean) => {
    const next = new Set(excludedFields);
    if (checked) next.delete(key);
    else next.add(key);
    onChange(columns.filter(column => next.has(column.key)).map(column => column.key));
  };

  return <div className="ur-column-picker">
    <Button type="button" variant="outline" size="sm" aria-expanded={open} onClick={() => setOpen(value => !value)} disabled={disabled}>
      Columns ({selectedCount}/{columns.length})
    </Button>
    {open && <fieldset className="ur-column-list" disabled={disabled}>
      <legend>Export columns</legend>
      <Button type="button" variant="ghost" size="sm" onClick={() => onChange([])}>Select all columns</Button>
      {columns.map(column => {
        const checked = !excluded.has(column.key);
        return <label key={column.key}>
          <input id={`${idPrefix}-column-${column.key}`} name={`exportFields[${column.key}]`} type="checkbox" checked={checked} disabled={disabled || (checked && selectedCount === 1)}
            onChange={event => toggle(column.key, event.target.checked)} />
          <span>{column.label}</span>
        </label>;
      })}
    </fieldset>}
  </div>;
}
