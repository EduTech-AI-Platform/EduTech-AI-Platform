import { useState, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import type { RootState } from "@/shared/auth/store/store";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { Button } from "@/shared/components/ui/button";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { UserReportFilters } from "../../components/user-report/UserReportFilters";
import { UserReportFilterDisclosure } from "../../components/user-report/UserReportFilterDisclosure";
import { UserReportResults, UserReportSummaryTable } from "../../components/user-report/UserReportResults";
import { UserReportExportHistory } from "../../components/user-report/UserReportExportHistory";
import { UserReportColumnPicker } from "../../components/user-report/UserReportColumnPicker";
import { UserOperationalReport } from "../../components/user-report/UserOperationalReport";
import { userReportApi } from "../../api/user-report.api";
import { useUserReport } from "../../hooks/useUserReport";
import { useUserReportExports } from "../../hooks/useUserReportExports";
import { getUserReportActorKey } from "../../utils/user-report-actor";
import type { UserReportCriteria, UserReportFormat, UserReportKind } from "../../types/user-report";
import { EMPTY_REPORT_FILTERS } from "../../types/user-report";
import "../../styles/user-report.css";

function UserAccountReport({ reportCode }: { reportCode: string }) {
  const isOnboarding = reportCode === "USER_ONBOARDING_OVERVIEW";
  const email = useSelector((state: RootState) => state.auth.email) ?? "";
  const access = useCurrentAccess();
  const actor = getUserReportActorKey(email, access.data);
  const permissions = new Set(access.data?.permissionCodes ?? []);
  const canRead = permissions.has("USER_REPORT_READ") && permissions.has("USER_READ");
  const canExport = canRead && permissions.has("USER_REPORT_EXPORT") && permissions.has("USER_EXPORT");
  const [draft, setDraft] = useState<UserReportCriteria>({ ...EMPTY_REPORT_FILTERS });
  const [applied, setApplied] = useState<UserReportCriteria | null>(null);
  const [page, setPage] = useState(0);
  const [kind, setKind] = useState<UserReportKind>(() => isOnboarding ? "DETAIL" : "STATUS");
  const [format, setFormat] = useState<UserReportFormat>("XLSX");
  const [excludeFields, setExcludeFields] = useState<string[]>([]);
  const [validationError, setValidationError] = useState("");
  const query = useUserReport(reportCode, applied, page, canRead, actor);
  const exports = useUserReportExports(canRead, actor, reportCode);
  const dirty = JSON.stringify(draft) !== JSON.stringify(applied);
  const ready = applied !== null && !dirty && query.preview.isSuccess && query.summary.isSuccess && !query.preview.isFetching && !query.summary.isFetching;
  const applyCriteria = (criteria: UserReportCriteria) => {
    const next = { ...criteria, search: criteria.search?.trim() || undefined };
    setValidationError(""); setPage(0); setApplied(next); setDraft(next);
    if (JSON.stringify(next) === JSON.stringify(applied)) { void query.preview.refetch(); void query.summary.refetch(); }
  };
  const apply = () => {
    if (draft.createdFrom && draft.createdTo && draft.createdFrom > draft.createdTo) { setValidationError("Start date must not be after end date."); return; }
    applyCriteria(draft);
  };
  const applyOnboardingPreset = (days?: 7 | 30) => {
    setKind("DETAIL");
    applyCriteria({ ...draft, status: "INVITED", setupCompleted: false, setupWaitingOverDays: days });
  };
  const showAllOnboardingMatches = () => applyCriteria({ ...draft, status: undefined, setupCompleted: undefined, setupWaitingOverDays: undefined });
  const pendingOnly = applied?.setupCompleted === false;
  return <div className="ur-page">
      {access.isLoading ? <p role="status">Loading access…</p> : !canRead ? <p role="alert">You need USER_REPORT_READ and USER_READ to view reports.</p> : <>
        <section className="ur-report-purpose" aria-labelledby="ur-report-purpose-title">
          <h2 id="ur-report-purpose-title">{isOnboarding ? "Setup progress" : "Account inventory"}</h2>
          <p>{isOnboarding
            ? "Track setup completion across account cohorts, then narrow to invited accounts that need follow-up."
            : "Review the current account population by status, department, user type, and role."}</p>
        </section>
        {isOnboarding && <div className="ur-onboarding-actions" aria-label="Onboarding follow-up shortcuts">
          <span>Follow up</span>
          <Button type="button" variant="ghost" onClick={showAllOnboardingMatches}>All matching accounts</Button>
          <Button type="button" variant="outline" onClick={() => applyOnboardingPreset()}>Invited, still waiting</Button>
          <Button type="button" variant="outline" onClick={() => applyOnboardingPreset(7)}>Waiting over 7 days</Button>
          <Button type="button" variant="outline" onClick={() => applyOnboardingPreset(30)}>Waiting over 30 days</Button>
        </div>}
        <UserReportFilterDisclosure criteria={draft}>
          <UserReportFilters reportMode={isOnboarding ? "onboarding" : "overview"} value={draft} onChange={setDraft} onApply={apply} onReset={() => { setDraft({ ...EMPTY_REPORT_FILTERS }); setValidationError(""); }} options={query.options.data}
            pending={query.preview.isFetching || query.summary.isFetching} error={validationError} />
        </UserReportFilterDisclosure>
        {query.options.isError && <p role="alert">Could not load filter options. <Button variant="outline" size="sm" onClick={() => query.options.refetch()}>Retry options</Button></p>}
        <section className="ur-section" aria-labelledby="report-results-title">
          <div className="ur-section-heading"><h2 id="report-results-title">{isOnboarding ? "Onboarding cohort" : "Account records"}</h2>
            <div className="ur-export-controls">
              <label className="ur-format-select">Export format<select id="user-report-export-format" name="format" aria-label="Export format" value={format} disabled={exports.create.isPending}
                onChange={event => setFormat(event.target.value as UserReportFormat)}>
                <option value="XLSX">Excel (.xlsx)</option><option value="CSV">CSV (.csv)</option>
              </select></label>
              {kind === "DETAIL" && <UserReportColumnPicker excludedFields={excludeFields} onChange={setExcludeFields} disabled={exports.create.isPending} />}
              <Button type="button" variant="outline" disabled={!canExport || !ready || exports.create.isPending}
                onClick={() => applied && exports.create.mutate({ criteria: applied, kind, format, excludeFields })}>
                {exports.create.isPending ? "Queueing…" : `Export ${format === "CSV" ? "CSV" : "Excel"}`}
              </Button>
            </div>
          </div>
          {!isOnboarding && <div className="ur-view-switch" role="group" aria-label="Report view">{([['DETAIL', 'User details'], ['STATUS', 'By status'], ['DEPARTMENT', 'By department']] as const).map(([value, label]) =>
            <Button type="button" variant={kind === value ? "secondary" : "ghost"} key={value} aria-pressed={kind === value} onClick={() => setKind(value)}>{label}</Button>)}</div>}
          {dirty && applied && <p role="status" className="ur-notice">Filters changed. Choose View report before exporting.</p>}
          {!applied ? <p className="ur-empty">Choose conditions above, then select View report.</p>
            : query.preview.isPending || query.summary.isPending ? <p role="status" className="ur-empty">Loading report…</p>
            : query.preview.isError || query.summary.isError ? <div role="alert" className="ur-empty"><p>{getApiErrorMessage(query.preview.error || query.summary.error, "Could not load the report.")}</p><Button variant="outline" onClick={() => { void query.preview.refetch(); void query.summary.refetch(); }}>Retry report</Button></div>
            : <>
              <p className="ur-help">{query.summary.data?.totalUsers.toLocaleString()} distinct users. Queried {query.summary.data && new Date(query.summary.data.generatedAt).toLocaleString()}. Exports use these conditions with data at generation time.</p>
              {applied.setupWaitingOverDays && <p className="ur-help">Invited accounts waiting for setup over {applied.setupWaitingOverDays} days.</p>}
              {isOnboarding && pendingOnly && <p className="ur-help">Completion rate is not shown for a pending-only follow-up list. Clear the onboarding shortcut to return to the full matching cohort.</p>}
              {isOnboarding && !pendingOnly && query.summary.data?.onboarding && <dl className="ur-onboarding-kpis" aria-label="Setup completion metrics">
                <div><dt>Setup completed</dt><dd>{query.summary.data.onboarding.completed.toLocaleString()}</dd></div>
                <div><dt>Invited, setup pending</dt><dd>{query.summary.data.onboarding.pending.toLocaleString()}</dd></div>
                <div><dt>Setup unconfirmed</dt><dd>{query.summary.data.onboarding.unknown.toLocaleString()}</dd></div>
                <div><dt>Completion rate</dt><dd>{query.summary.data.onboarding.completionRate == null ? "N/A"
                  : new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 }).format(query.summary.data.onboarding.completionRate)}</dd></div>
              </dl>}
              {!isOnboarding && !!query.summary.data?.userTypes?.length && <UserReportSummaryTable groups={query.summary.data.userTypes} label="User type" />}
              {isOnboarding && !!query.summary.data?.waitingBuckets?.length && <UserReportSummaryTable groups={query.summary.data.waitingBuckets} label="Invited setup waiting time" />}
              {isOnboarding && !!query.summary.data?.cohorts?.length && <UserReportSummaryTable groups={query.summary.data.cohorts} label="Creation cohort (month)" />}
              <p className="ur-help">Applied: {applied.status || "All statuses"}; user type {applied.userType || "All types"}; department {query.options.data?.departments.find(d => d.id === applied.departmentId)?.label || "All permitted departments"}{applied.departmentId ? (applied.includeDescendants ? " (including children)" : " (selected only)") : ""}; role {query.options.data?.roles.find(r => r.id === applied.roleId)?.label || "All roles"}; setup {applied.setupCompleted === undefined ? "Any" : applied.setupCompleted ? "Completed" : "Not completed"}; created {applied.createdFrom || "any start"} – {applied.createdTo || "any end"}{applied.search ? `; search: ${applied.search}` : ""}.</p>
              {!query.summary.data?.totalUsers ? <p className="ur-empty">No accounts match these conditions.</p>
                : isOnboarding ? <><UserReportResults rows={query.preview.data?.content ?? []} mode="onboarding" />
                  <div className="ur-pagination"><span>Page {page + 1} of {query.preview.data?.totalPages || 1}</span><Button variant="outline" disabled={page === 0 || query.preview.isFetching} onClick={() => setPage(p => p - 1)}>Previous</Button><Button variant="outline" disabled={page + 1 >= (query.preview.data?.totalPages || 1) || query.preview.isFetching} onClick={() => setPage(p => p + 1)}>Next</Button></div></>
                : kind === "DETAIL" ? <><UserReportResults rows={query.preview.data?.content ?? []} mode="overview" />
                  <div className="ur-pagination"><span>Page {page + 1} of {query.preview.data?.totalPages || 1}</span><Button variant="outline" disabled={page === 0 || query.preview.isFetching} onClick={() => setPage(p => p - 1)}>Previous</Button><Button variant="outline" disabled={page + 1 >= (query.preview.data?.totalPages || 1) || query.preview.isFetching} onClick={() => setPage(p => p + 1)}>Next</Button></div></>
                  : <><UserReportSummaryTable groups={kind === "STATUS" ? query.summary.data!.statuses : query.summary.data!.departments} label={kind === "STATUS" ? "Account status" : "Department"} />{kind === "DEPARTMENT" && <p className="ur-help">Users in multiple departments count in each group. Group totals may exceed the distinct user total.</p>}</>}
            </>}
        </section>
        <UserReportExportHistory jobs={exports.history.data} loading={exports.history.isPending} error={exports.history.isError} onRetry={() => exports.history.refetch()}
          onDownload={(id, jobFormat) => exports.download.mutate({ id, format: jobFormat })}
          downloading={exports.download.isPending ? exports.download.variables?.id : undefined} canExport={canExport} />
      </>}
    </div>;
}

export default function UserReportPage() {
  const email = useSelector((state: RootState) => state.auth.email) ?? "";
  const access = useCurrentAccess();
  const actor = getUserReportActorKey(email, access.data);
  const permissions = new Set(access.data?.permissionCodes ?? []);
  const canRead = permissions.has("USER_READ") && permissions.has("USER_REPORT_READ");
  const cache = useQueryClient();
  const [code, setCode] = useState(() => new URLSearchParams(window.location.search).get("reportCode") || "USER_ACCOUNT_OVERVIEW");
  const catalog = useQuery({ queryKey: ["user-report-catalog", actor], queryFn: () => userReportApi.catalog(), enabled: canRead,
    retry: false, staleTime: 60_000, refetchOnWindowFocus: false });
  const available = (catalog.data ?? []).filter(entry => entry.ready && entry.requiredPermissions.every(permission => permissions.has(permission)));
  const selected = available.find(entry => entry.code === code);
  const cleanupTimers = useRef(new Map<string, number>());
  useEffect(() => {
    const timers = cleanupTimers.current;
    const pending = timers.get(actor);
    if (pending !== undefined) {
      window.clearTimeout(pending);
      timers.delete(actor);
    }
    return () => {
      // React StrictMode replays effect cleanup during development. Defer cache disposal
      // so the immediate setup can cancel that simulated unmount. Catalog metadata is
      // actor-scoped and safe to retain for its 60-second stale window; keeping it avoids
      // returning to a full-page catalog loading state on normal route navigation.
      const timer = window.setTimeout(() => {
        const predicate = (query: { queryKey: readonly unknown[] }) => {
          const key = String(query.queryKey[0]);
          return key.startsWith("user-report-") && key !== "user-report-catalog" && query.queryKey[1] === actor;
        };
        void cache.cancelQueries({ predicate });
        cache.removeQueries({ predicate });
        timers.delete(actor);
      }, 0);
      timers.set(actor, timer);
    };
  }, [actor, cache]);
  return <PageScaffold title="User Reports" description="Review accounts, onboarding and current access within your assigned scope." pathName={{ "user-reports": "User Reports" }}>
    {access.isLoading ? <p role="status">Loading access…</p> : !canRead ? <p role="alert">You need USER_REPORT_READ and USER_READ to view reports.</p>
      : catalog.isPending ? <p role="status">Loading report catalog…</p> : catalog.isError ? <p role="alert">Could not load report catalog. <Button variant="outline" onClick={() => catalog.refetch()}>Retry catalog</Button></p>
      : <><label className="ur-format-select">Report<select id="user-report-report-code" name="reportCode" aria-label="Report" value={selected?.code ?? ""} onChange={event => {
        const value = event.target.value; setCode(value); const url = new URL(window.location.href); url.searchParams.set("reportCode", value); window.history.replaceState(null, "", url);
      }}><option value="" disabled>Choose an available report</option>{available.map(entry => <option key={entry.code} value={entry.code}>{entry.title}</option>)}</select></label>
        {!selected ? <p role="status">This report is unavailable or outside your current permissions. Choose an available report.</p>
          : code === "USER_ACCOUNT_OVERVIEW" || code === "USER_ONBOARDING_OVERVIEW" ? <UserAccountReport key={actor + code} reportCode={code} />
          : <UserOperationalReport key={actor + code} actor={actor} entry={selected} permissions={permissions} />}
      </>}
  </PageScaffold>;
}
