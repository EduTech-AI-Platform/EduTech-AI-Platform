import { useState } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "@/shared/auth/store/store";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { Button } from "@/shared/components/ui/button";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { UserReportFilters } from "../../components/user-report/UserReportFilters";
import { UserReportResults, UserReportSummaryTable } from "../../components/user-report/UserReportResults";
import { UserReportExportHistory } from "../../components/user-report/UserReportExportHistory";
import { useUserReport } from "../../hooks/useUserReport";
import { useUserReportExports } from "../../hooks/useUserReportExports";
import type { UserReportCriteria, UserReportKind } from "../../types/user-report";
import { EMPTY_REPORT_FILTERS } from "../../types/user-report";
import "../../styles/user-report.css";

export default function UserReportPage() {
  const actor = useSelector((state: RootState) => state.auth.email) ?? "";
  const access = useCurrentAccess();
  const permissions = new Set(access.data?.permissionCodes ?? []);
  const canRead = permissions.has("USER_REPORT_READ") && permissions.has("USER_READ");
  const canExport = canRead && permissions.has("USER_REPORT_EXPORT") && permissions.has("USER_EXPORT");
  const [draft, setDraft] = useState<UserReportCriteria>({ ...EMPTY_REPORT_FILTERS });
  const [applied, setApplied] = useState<UserReportCriteria | null>(null);
  const [page, setPage] = useState(0);
  const [kind, setKind] = useState<UserReportKind>("DETAIL");
  const [validationError, setValidationError] = useState("");
  const query = useUserReport(applied, page, canRead, actor);
  const exports = useUserReportExports(canRead, actor);
  const dirty = JSON.stringify(draft) !== JSON.stringify(applied);
  const ready = applied !== null && !dirty && query.preview.isSuccess && query.summary.isSuccess && !query.preview.isFetching && !query.summary.isFetching;
  const apply = () => {
    if (draft.createdFrom && draft.createdTo && draft.createdFrom > draft.createdTo) { setValidationError("Start date must not be after end date."); return; }
    setValidationError(""); setPage(0); setApplied({ ...draft, search: draft.search?.trim() || undefined });
    setDraft({ ...draft, search: draft.search?.trim() || undefined });
    if (JSON.stringify(draft) === JSON.stringify(applied)) { void query.preview.refetch(); void query.summary.refetch(); }
  };
  return <PageScaffold title="User Reports" description="Review account data within your assigned scope and export a private Excel report." pathName={{ "user-reports": "User Reports" }}>
    <div className="ur-page">
      {access.isLoading ? <p role="status">Loading access…</p> : !canRead ? <p role="alert">You need USER_REPORT_READ and USER_READ to view reports.</p> : <>
        <UserReportFilters value={draft} onChange={setDraft} onApply={apply} onReset={() => { setDraft({ ...EMPTY_REPORT_FILTERS }); setValidationError(""); }} options={query.options.data}
          pending={query.preview.isFetching || query.summary.isFetching} error={validationError} />
        {query.options.isError && <p role="alert">Could not load filter options. <Button variant="outline" size="sm" onClick={() => query.options.refetch()}>Retry options</Button></p>}
        <section className="ur-section" aria-labelledby="report-results-title">
          <div className="ur-section-heading"><h2 id="report-results-title">Results</h2>
            <Button type="button" variant="outline" disabled={!canExport || !ready || exports.create.isPending} onClick={() => applied && exports.create.mutate({ criteria: applied, kind })}>{exports.create.isPending ? "Queueing…" : "Export Excel"}</Button>
          </div>
          <div className="ur-view-switch" role="group" aria-label="Report view">{([['DETAIL', 'User details'], ['STATUS', 'By status'], ['DEPARTMENT', 'By department']] as const).map(([value, label]) =>
            <Button type="button" variant={kind === value ? "secondary" : "ghost"} key={value} aria-pressed={kind === value} onClick={() => setKind(value)}>{label}</Button>)}</div>
          {dirty && applied && <p role="status" className="ur-notice">Filters changed. Choose View report before exporting.</p>}
          {!applied ? <p className="ur-empty">Choose conditions above, then select View report.</p>
            : query.preview.isPending || query.summary.isPending ? <p role="status" className="ur-empty">Loading report…</p>
            : query.preview.isError || query.summary.isError ? <div role="alert" className="ur-empty"><p>{getApiErrorMessage(query.preview.error || query.summary.error, "Could not load the report.")}</p><Button variant="outline" onClick={() => { void query.preview.refetch(); void query.summary.refetch(); }}>Retry report</Button></div>
            : <>
              <p className="ur-help">{query.summary.data?.totalUsers.toLocaleString()} distinct users. Queried {query.summary.data && new Date(query.summary.data.generatedAt).toLocaleString()}. Exports use these conditions with data at generation time.</p>
              <p className="ur-help">Applied: {applied.status || "All statuses"}; department {query.options.data?.departments.find(d => d.id === applied.departmentId)?.label || "All permitted departments"}{applied.departmentId ? (applied.includeDescendants ? " (including children)" : " (selected only)") : ""}; role {query.options.data?.roles.find(r => r.id === applied.roleId)?.label || "All roles"}; setup {applied.setupCompleted === undefined ? "Any" : applied.setupCompleted ? "Completed" : "Not completed"}; created {applied.createdFrom || "any start"} – {applied.createdTo || "any end"}{applied.search ? `; search: ${applied.search}` : ""}.</p>
              {!query.summary.data?.totalUsers ? <p className="ur-empty">No accounts match these conditions.</p>
                : kind === "DETAIL" ? <><UserReportResults rows={query.preview.data?.content ?? []} />
                  <div className="ur-pagination"><span>Page {page + 1} of {query.preview.data?.totalPages || 1}</span><Button variant="outline" disabled={page === 0 || query.preview.isFetching} onClick={() => setPage(p => p - 1)}>Previous</Button><Button variant="outline" disabled={page + 1 >= (query.preview.data?.totalPages || 1) || query.preview.isFetching} onClick={() => setPage(p => p + 1)}>Next</Button></div></>
                  : <><UserReportSummaryTable groups={kind === "STATUS" ? query.summary.data!.statuses : query.summary.data!.departments} label={kind === "STATUS" ? "Account status" : "Department"} />{kind === "DEPARTMENT" && <p className="ur-help">Users in multiple departments count in each group. Group totals may exceed the distinct user total.</p>}</>}
            </>}
        </section>
        <UserReportExportHistory jobs={exports.history.data} loading={exports.history.isPending} error={exports.history.isError} onRetry={() => exports.history.refetch()} onDownload={id => exports.download.mutate(id)} downloading={exports.download.isPending ? exports.download.variables : undefined} canExport={canExport} />
      </>}
    </div>
  </PageScaffold>;
}
