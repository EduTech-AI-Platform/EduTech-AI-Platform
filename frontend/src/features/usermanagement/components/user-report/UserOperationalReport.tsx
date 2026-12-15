import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/shared/components/ui/button";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { userReportApi } from "../../api/user-report.api";
import { UserReportFilters } from "./UserReportFilters";
import { UserReportFilterDisclosure } from "./UserReportFilterDisclosure";
import { EMPTY_REPORT_FILTERS } from "../../types/user-report";
import type { UserReportCriteria, UserReportFormat, UserReportCatalogEntry } from "../../types/user-report";

const labels: Record<string, string> = {
  lastSuccessAt: "Last successful sign-in", historyStatus: "History coverage",
  successfulLogins: "Successful sign-ins", failedLogins: "Failed sign-ins",
  activityDate: "Sign-in date",
};
const label = (key: string) => labels[key] ?? key.replace(/([A-Z])/g, " $1").replace(/^./, c => c.toUpperCase());
function display(value: unknown): string {
  if (value == null) return "—";
  if (Array.isArray(value)) return value.map(display).join(", ") || "None";
  if (typeof value === "object") {
    const permission = value as { code?: string; active?: boolean };
    return permission.code ? `${permission.code}${permission.active === false ? " (inactive)" : ""}` : JSON.stringify(value);
  }
  return String(value);
}
function displayField(field: string, value: unknown): string {
  if (field === "historyStatus") return ({
    RECORDED: "Sign-in recorded", NO_SUCCESS_RECORDED: "No successful sign-in since rollout",
    UNKNOWN_HISTORY: "History unknown before rollout",
  } as Record<string, string>)[String(value)] ?? display(value);
  if (field === "lastSuccessAt" && typeof value === "string") return new Date(value).toLocaleString();
  return display(value);
}
export function UserOperationalReport({ entry, actor, permissions }: { entry: UserReportCatalogEntry; actor: string; permissions: Set<string> }) {
  const session = useRef<{ controller: AbortController; active: boolean } | null>(null);
  useEffect(() => { const origin = { controller: new AbortController(), active: true }; session.current = origin; return () => { origin.active = false; origin.controller.abort(); }; }, [actor, entry.code]);
  const [draft, setDraft] = useState<UserReportCriteria>({ ...EMPTY_REPORT_FILTERS });
  const [capability, setCapability] = useState("");
  const [applied, setApplied] = useState<{ criteria: UserReportCriteria; capability: string } | null>(null);
  const [page, setPage] = useState(0);
  const [format, setFormat] = useState<UserReportFormat>("XLSX");
  const [excluded, setExcluded] = useState<string[]>([]);
  const [validation, setValidation] = useState("");
  const [batch, setBatch] = useState<number | null>(null);
  const [rowPage, setRowPage] = useState(0);
  const rows = useQuery({ queryKey: ["user-report-import-rows", actor, batch, rowPage, applied],
    queryFn: ({ signal }) => userReportApi.importRows(batch!, applied!.criteria, rowPage, signal), enabled: batch !== null && applied !== null, retry: false });
  const options = useQuery({ queryKey: ["user-report-options", actor], queryFn: ({ signal }) => userReportApi.options(signal) });
  const result = useQuery({ queryKey: ["user-report-operational", actor, entry.code, applied, page],
    queryFn: ({ signal }) => userReportApi.operational(entry.code, applied!.criteria, applied!.capability, page, signal), enabled: applied !== null, retry: false });
  const dirty = !applied || JSON.stringify(draft) !== JSON.stringify(applied.criteria) || capability.trim() !== applied.capability;
  const canExport = entry.exportPermissions.every(code => permissions.has(code));
  const download = useMutation({
    mutationFn: async () => {
      const origin = session.current; if (!origin?.active) throw new Error("Report session changed");
      return { blob: await userReportApi.operationalDownload(entry.code, applied!.criteria, applied!.capability, format, result.data!.fields.filter(field => !excluded.includes(field)), origin.controller.signal), format, session: origin };
    },
    onSuccess: ({ blob, format: savedFormat, session: origin }) => {
      if (!origin.active || origin.controller.signal.aborted) return;
      const url = URL.createObjectURL(blob); const link = document.createElement("a");
      link.href = url; link.download = `${entry.code.toLowerCase()}.${savedFormat.toLowerCase()}`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  });
  return <section className="ur-section" aria-label={entry.title}>
    <h2>{entry.title}</h2>
    {entry.description && <p className="ur-help">{entry.description}</p>}
    {entry.code === "USER_ACCESS_REVIEW" && <label className="ur-format-select">Sensitive capability (permission code)
      <input id="user-report-sensitive-capability" name="capability" aria-label="Sensitive capability" value={capability} maxLength={100} placeholder="e.g. USER_ASSIGN_ROLE" onChange={event => setCapability(event.target.value)} />
    </label>}
    <UserReportFilterDisclosure criteria={draft}>
    <UserReportFilters batchMode={entry.code === "USER_IMPORT_OPERATIONS"} reportMode={entry.code === "USER_ACCOUNT_LIFECYCLE" ? "lifecycle" : entry.code === "USER_LOGIN_ACTIVITY" ? "loginActivity" : "general"} value={draft} onChange={setDraft} options={options.data} pending={result.isFetching} error={validation}
      onReset={() => { setDraft({ ...EMPTY_REPORT_FILTERS }); setCapability(""); setValidation(""); }} onApply={() => {
        if (draft.createdFrom && draft.createdTo && draft.createdFrom > draft.createdTo) { setValidation("Start date must not be after end date."); return; }
        setValidation(""); setPage(0); setExcluded([]); setBatch(null); setRowPage(0); setApplied({ criteria: { ...draft }, capability: capability.trim() });
        if (!dirty) void result.refetch();
      }} />
    </UserReportFilterDisclosure>
    {options.isError && <p role="alert">Could not load filters. <Button variant="outline" onClick={() => options.refetch()}>Retry filters</Button></p>}
    <div className="ur-export-controls">
      <label className="ur-format-select">Export format<select id="user-report-export-format" name="format" aria-label="Export format" value={format} onChange={event => setFormat(event.target.value as UserReportFormat)}><option value="XLSX">Excel (.xlsx)</option><option value="CSV">CSV (.csv)</option></select></label>
      <Button variant="outline" disabled={!canExport || dirty || !result.isSuccess || result.isFetching || download.isPending} onClick={() => download.mutate()}>{download.isPending ? "Exporting…" : format === "XLSX" ? "Export Excel" : "Export CSV"}</Button>
    </div>
    {download.isError && <p role="alert">{getApiErrorMessage(download.error, "Could not export this report. Refresh and try again.")}</p>}
    {applied && dirty && <p role="status">Filters changed. Choose View report before exporting.</p>}
    {!applied ? <p className="ur-empty">Choose conditions, then select View report.</p> : result.isPending ? <p role="status">Loading report…</p>
      : result.isError ? <p role="alert">{getApiErrorMessage(result.error, "Could not load this report.")} <Button variant="outline" onClick={() => result.refetch()}>Retry report</Button></p>
      : result.data && <>
        <p className="ur-help">{result.data.totalElements} {entry.grain || "report"} rows{result.data.totalUsers === null ? "" : `; ${result.data.totalUsers} distinct users`}. As of {new Date(result.data.generatedAt).toLocaleString()}.</p>
        {result.data.warnings.map(warning => <p className="ur-notice" key={warning}>{warning}</p>)}
        {entry.code === "USER_LOGIN_ACTIVITY" && Array.isArray(result.data.dailyActivity) && <section aria-label="Daily sign-in counts">
          <h3>Daily sign-in counts</h3>
          {result.data.dailyActivity.length === 0 ? <p className="ur-empty">No recorded sign-ins match these account and date filters.</p> : <div className="ur-table-scroll"><table>
            <thead><tr><th>Sign-in date</th><th>Successful sign-ins</th><th>Failed sign-ins</th></tr></thead>
            <tbody>{result.data.dailyActivity.map(day => <tr key={day.activityDate}>
              <td>{day.activityDate}</td><td>{day.successfulLogins}</td><td>{day.failedLogins}</td>
            </tr>)}</tbody>
          </table></div>}
        </section>}
        <details><summary>Export columns</summary><div className="flex flex-wrap gap-4">{result.data.fields.map(field => <label key={field}>
          <input id={`user-report-operational-field-${field}`} name={`exportFields[${field}]`} type="checkbox" checked={!excluded.includes(field)} disabled={!excluded.includes(field) && excluded.length === result.data.fields.length - 1}
            onChange={event => setExcluded(previous => event.target.checked ? previous.filter(key => key !== field) : [...previous, field])} /> {label(field)}</label>)}</div></details>
        {result.data.totalElements === 0 ? <p className="ur-empty">No records match these conditions.</p> : <div className="ur-table-scroll"><table><thead><tr>{result.data.fields.map(field => <th key={field}>{label(field)}</th>)}</tr></thead>
          <tbody>{result.data.content.map((row, index) => <tr key={String(row.assignmentId ?? row.eventId ?? row.userId ?? index) + ":" + index}>{result.data.fields.map(field => <td key={field}>{field === "batchId" ? <Button variant="ghost" disabled={dirty} onClick={() => { setBatch(Number(row[field])); setRowPage(0); }}>Batch {display(row[field])} rows</Button> : displayField(field, row[field])}</td>)}</tr>)}</tbody></table></div>}
        {result.data.totalElements > 20 && <div className="ur-pagination"><span>Page {page + 1} of {Math.ceil(result.data.totalElements / 20)}</span><Button variant="outline" disabled={page === 0 || result.isFetching} onClick={() => setPage(value => value - 1)}>Previous</Button><Button variant="outline" disabled={(page + 1) * 20 >= result.data.totalElements || result.isFetching} onClick={() => setPage(value => value + 1)}>Next</Button></div>}
        {batch !== null && <section aria-label={`Batch ${batch} row outcomes`}><h3>Batch {batch} row outcomes</h3>
          {rows.isPending ? <p role="status">Loading rows…</p> : rows.isError ? <p role="alert">Could not load batch rows. <Button variant="outline" onClick={() => rows.refetch()}>Retry rows</Button></p> : rows.data && <>
            <div className="ur-table-scroll"><table><thead><tr>{rows.data.fields.map(field => <th key={field}>{label(field)}</th>)}</tr></thead><tbody>{rows.data.content.map((row, i) => <tr key={i}>{rows.data.fields.map(field => <td key={field}>{display(row[field])}</td>)}</tr>)}</tbody></table></div>
            <p className="ur-help">Raw input and credentials are excluded. {rows.data.totalElements} rows.</p>
            {rows.data.totalElements > 20 && <div className="ur-pagination"><Button variant="outline" disabled={rowPage === 0} onClick={() => setRowPage(p => p - 1)}>Previous rows</Button><Button variant="outline" disabled={(rowPage + 1) * 20 >= rows.data.totalElements} onClick={() => setRowPage(p => p + 1)}>Next rows</Button></div>}
          </>}</section>}
      </>}
  </section>;
}
