import type { ReactNode } from "react";
import { Button } from "@/shared/components/ui/button";
import type { ReportFormat } from "./types";

export function ReportExportControls({ idPrefix, format, onFormat, formatDisabled = false, disabled, busyLabel, onExport, children }: {
  idPrefix: string; format: ReportFormat; onFormat: (format: ReportFormat) => void; formatDisabled?: boolean;
  disabled: boolean; busyLabel?: string; onExport: () => void; children?: ReactNode;
}) {
  return <div className="ur-export-controls">
    <label className="ur-format-select">Export format<select id={`${idPrefix}-export-format`} name="format" aria-label="Export format" value={format} disabled={formatDisabled}
      onChange={event => onFormat(event.target.value as ReportFormat)}>
      <option value="XLSX">Excel (.xlsx)</option><option value="CSV">CSV (.csv)</option>
    </select></label>
    {children}
    <Button type="button" variant="outline" disabled={disabled} onClick={onExport}>
      {busyLabel ?? `Export ${format === "CSV" ? "CSV" : "Excel"}`}
    </Button>
  </div>;
}
