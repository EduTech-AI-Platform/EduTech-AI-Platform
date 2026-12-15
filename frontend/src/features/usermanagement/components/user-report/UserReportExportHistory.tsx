import { USER_REPORT_COLUMNS, type UserReportFormat, type UserReportJob } from "../../types/user-report";
import { Button } from "@/shared/components/ui/button";

const date = (value?: string) => value ? new Date(value).toLocaleString() : "—";
export function UserReportExportHistory({ jobs, loading, error, onRetry, onDownload, downloading, canExport }: {
  jobs?: UserReportJob[]; loading: boolean; error: boolean; onRetry: () => void;
  onDownload: (id: number, format: UserReportFormat) => void; downloading?: number; canExport: boolean;
}) {
  return <section className="ur-section" aria-labelledby="report-history-title">
    <div className="ur-section-heading"><h2 id="report-history-title">Export history</h2><Button type="button" variant="ghost" size="sm" onClick={onRetry}>Refresh</Button></div>
    <p className="ur-help">Only your exports appear here. Ready files have a limited download window.</p>
    {loading ? <p role="status">Loading exports…</p> : error ? <div role="alert">Could not load export history. <Button variant="outline" onClick={onRetry}>Retry</Button></div>
      : !jobs?.length ? <p className="ur-empty">No exports yet. Apply filters and choose Export.</p>
      : <div className="ur-table-scroll"><table><caption className="sr-only">Your report exports</caption><thead><tr><th>Report</th><th>Created</th><th>Status</th><th>Expires</th><th>Action</th></tr></thead>
        <tbody>{jobs.map(j => <tr key={j.id}><td><span className="font-medium">#{j.id} {j.kind === "DETAIL" ? "User details" : j.kind === "STATUS" ? "By status" : "By department"}</span>
          <span className="ur-format-badge">{j.format ?? "XLSX"}</span>
          <span className="ur-subline">{j.criteria.status || "All statuses"}, {j.criteria.createdFrom || "Any start"} – {j.criteria.createdTo || "Any end"}</span>
          {!!j.excludeFields?.length && <span className="ur-subline">Omitted: {j.excludeFields.map(key => USER_REPORT_COLUMNS.find(column => column.key === key)?.label ?? key).join(", ")}</span>}</td>
          <td>{date(j.createdAt)}</td><td><span role={j.state === "QUEUED" || j.state === "PROCESSING" ? "status" : undefined}>{j.state}</span>{j.error && <span className="ur-subline">{j.error}</span>}</td><td>{date(j.expiresAt)}</td>
          <td>{j.state === "READY" ? <Button type="button" size="sm" variant="outline" disabled={!canExport || downloading !== undefined} onClick={() => onDownload(j.id, j.format ?? "XLSX")}>{downloading === j.id ? "Downloading…" : "Download"}</Button> : "—"}</td>
        </tr>)}</tbody></table></div>}
  </section>;
}
