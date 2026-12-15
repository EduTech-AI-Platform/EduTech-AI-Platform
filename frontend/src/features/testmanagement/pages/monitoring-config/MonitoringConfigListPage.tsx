import { monitoringConfigApi } from "@/features/testmanagement/api/monitoring-config.api";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { useAuth } from "@/shared/auth/context/AuthContext";
import { getMonitoringConfigErrorMessage, isValidAssessmentUuid } from "@/features/testmanagement/utils/monitoring-config.utils";
import type { MonitoringConfigResponse, MonitoringRuleResponse } from "@/features/testmanagement/types";
import { ADMIN_ROLE, normalizeRole } from "@/shared/utils/rbac.utils";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ListFilter, Plus, RefreshCw } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

const PAGE_SIZE = 10;

function getRuleDescription(rule: MonitoringRuleResponse): string {
  const parameters = rule.parameters;
  const thresholds = parameters.levelThresholds as Record<string, number> | undefined;
  const level = parameters.level as string | undefined;
  const threshold = Number(parameters.threshold);
  const awayDurationThreshold = Number(parameters.awayDurationThresholdSeconds);
  const unit = rule.anomalyType === "AWAY_TOO_LONG" ? "seconds" : "violations";
  const thresholdSummary = level && Number.isInteger(threshold) && threshold > 0
    ? ` · ${level} at ${threshold} ${unit}`
    : rule.anomalyType === "AWAY_TOO_LONG" && Number.isInteger(awayDurationThreshold) && awayDurationThreshold > 0
      ? ` · ${awayDurationThreshold} seconds per away period`
    : thresholds
      ? ` · LOW ${thresholds.LOW ?? "—"} / MED ${thresholds.MEDIUM ?? "—"} / HIGH ${thresholds.HIGH ?? "—"} / CRIT ${thresholds.CRITICAL ?? "—"}`
      : "";
  return `${rule.anomalyType.replaceAll("_", " ")}${rule.enabled ? "" : " (disabled)"}${thresholdSummary}`;
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

function ConfigRow({ config, onOpen }: { config: MonitoringConfigResponse; onOpen: (assessmentId: string) => void }) {
  return (
    <tr className="align-top hover:bg-slate-50/70">
      <td className="px-4 py-4"><p className="font-mono text-xs text-slate-700">{config.assessmentId}</p><p className="mt-1 text-xs text-slate-500">Created {formatDate(config.createdAt)}</p></td>
      <td className="px-4 py-4"><span className={"rounded-full px-2.5 py-1 text-xs font-semibold " + (config.enabled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600")}>{config.enabled ? "Enabled" : "Disabled"}</span></td>
      <td className="px-4 py-4 text-sm font-semibold text-slate-800">v{config.configVersion}</td>
      <td className="px-4 py-4 text-sm text-slate-700">{config.pauseAtLevel ?? "—"}</td>
      <td className="max-w-[360px] px-4 py-4"><ul className="space-y-1 text-xs text-slate-600">
        {config.totalViolationLevelThresholds && <li className="font-semibold text-slate-800">Incident Levels (Total Violations): LOW {config.totalViolationLevelThresholds.LOW} / MEDIUM {config.totalViolationLevelThresholds.MEDIUM} / HIGH {config.totalViolationLevelThresholds.HIGH} / CRITICAL {config.totalViolationLevelThresholds.CRITICAL}</li>}
        {!config.totalViolationLevelThresholds && config.totalViolationThreshold && config.incidentLevel && <li className="font-semibold text-slate-800">Incident Level: {config.incidentLevel} at {config.totalViolationThreshold} Total Violations</li>}
        {config.rules.map((rule) => <li key={rule.id}>{getRuleDescription(rule)}</li>)}
      </ul></td>
      <td className="px-4 py-4 text-right"><Button size="sm" variant="outline" onClick={() => onOpen(config.assessmentId)}>Open dashboard <ArrowRight className="ml-1.5 h-3.5 w-3.5" /></Button></td>
    </tr>
  );
}

export default function MonitoringConfigListPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialAssessmentId = searchParams.get("assessmentId") ?? "";
  const [assessmentIdInput, setAssessmentIdInput] = useState(initialAssessmentId);
  const [assessmentIdFilter, setAssessmentIdFilter] = useState(initialAssessmentId);
  const [page, setPage] = useState(0);
  const roles = user?.roles?.length ? user.roles : user?.role ? [user.role] : [];
  const isAdmin = roles.map(normalizeRole).includes(ADMIN_ROLE);
  const normalizedFilter = assessmentIdFilter.trim();
  const isFilterValid = normalizedFilter === "" || isValidAssessmentUuid(normalizedFilter);
  const canLoadList = isAdmin || isValidAssessmentUuid(normalizedFilter);

  const configsQuery = useQuery({
    queryKey: ["monitoring-configs-list", normalizedFilter || "all", page],
    queryFn: () => monitoringConfigApi.getAll({
      ...(normalizedFilter ? { assessmentId: normalizedFilter } : {}),
      page,
      size: PAGE_SIZE,
    }),
    enabled: canLoadList,
    retry: false,
  });

  const applyFilter = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextFilter = assessmentIdInput.trim();
    if (nextFilter && !isValidAssessmentUuid(nextFilter)) return;
    setAssessmentIdFilter(nextFilter);
    setPage(0);
    setSearchParams(nextFilter ? { assessmentId: nextFilter } : {});
  };

  const openDashboard = (assessmentId: string) => {
    navigate(`/teacher/assessments/${assessmentId}/monitoring`);
  };

  const content = configsQuery.data?.content ?? [];
  const totalElements = configsQuery.data?.totalElements ?? content.length;
  const pageCount = Math.max(configsQuery.data?.totalPages ?? 0, 1);
  const isLoading = configsQuery.isLoading;
  const queryError = configsQuery.error;

  return (
    <MainLayout pathName={{ "monitoring-configs": "Monitoring Configurations" }}>
      <div className="mx-auto w-full max-w-7xl space-y-5 pb-8">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-1 flex items-center gap-2 text-sm font-medium text-primary"><ListFilter className="h-4 w-4" /> TEST MANAGEMENT</p>
            <h1 className="text-2xl font-semibold tracking-tight">Monitoring Configurations</h1>
            <p className="mt-1 text-sm text-muted-foreground">Configurations are loaded from the Monitoring API.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3"><Button onClick={() => navigate("/monitoring-configs/create")}><Plus className="mr-1.5 h-4 w-4" />Create configuration</Button></div>
        </header>

        <form onSubmit={applyFilter} className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="min-w-[280px] flex-1 space-y-2">
            <label htmlFor="monitoring-config-assessment-filter" className="text-sm font-medium text-slate-800">Assessment ID filter</label>
            <input id="monitoring-config-assessment-filter" value={assessmentIdInput} onChange={(event) => setAssessmentIdInput(event.target.value)} placeholder={isAdmin ? "Leave empty to list all configurations" : "Enter the Assessment UUID"} className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </div>
          <Button type="submit" variant="outline"><RefreshCw className="mr-1.5 h-4 w-4" />Apply filter</Button>
        </form>

        {!isFilterValid ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">Enter a valid Assessment UUID to list configurations.</div>
            : !canLoadList ? <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">Enter the Assessment ID to load its Monitoring Configuration.</div>
            : isLoading ? <div role="status" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">Loading Monitoring Configurations…</div>
              : queryError ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{getMonitoringConfigErrorMessage(queryError, "Could not load Monitoring Configurations.")}</div>
                : content.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">No Monitoring Configurations were found for this filter.</div>
                  : <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="font-semibold text-slate-900">Saved configurations</h2><p className="mt-1 text-xs text-slate-500">{totalElements} configuration(s)</p></div></div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[1050px] text-left text-sm">
                        <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3 font-semibold">Assessment</th><th className="px-4 py-3 font-semibold">Monitoring</th><th className="px-4 py-3 font-semibold">Version</th><th className="px-4 py-3 font-semibold">Pause at</th><th className="px-4 py-3 font-semibold">Rules</th><th className="px-4 py-3 text-right font-semibold">Action</th></tr></thead>
                        <tbody className="divide-y divide-slate-100">{content.map((config) => <ConfigRow key={config.id} config={config} onOpen={openDashboard} />)}</tbody>
                      </table>
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
                      <span>Page {page + 1} of {pageCount}</span>
                      <div className="flex gap-2"><Button type="button" size="sm" variant="outline" disabled={page <= 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>Previous</Button><Button type="button" size="sm" variant="outline" disabled={page + 1 >= pageCount} onClick={() => setPage((value) => value + 1)}>Next</Button></div>
                    </div>
                  </div>}
      </div>
    </MainLayout>
  );
}
