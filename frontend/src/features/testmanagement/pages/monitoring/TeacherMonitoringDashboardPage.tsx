import { MONITORING_TEXT_LIMITS } from "@/features/testmanagement/utils/questionLimits";
import { useCallback, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { useParams } from "react-router-dom";
import { Activity, ArrowDown, ArrowUp, BellRing, ChevronLeft, ChevronRight, FileSearch, Play, Radio, ShieldAlert } from "lucide-react";
import { useAuth } from "@/shared/auth/context/AuthContext";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { monitoringConfigApi } from "@/features/testmanagement/api/monitoring-config.api";
import monitoringSessionApi from "@/features/testmanagement/api/monitoring-session.api";
import { useMonitoringAlerts } from "@/features/testmanagement/hooks/useMonitoringAlerts";
import type { AnomalyReviewResult, AnomalyReviewStatus, AnomalySignalDetail, AnomalySignalResponse } from "@/features/testmanagement/types/monitoring-session";
import type { MonitoringConfigResponse, ViolationLevel } from "@/features/testmanagement/types/monitoring_config";
import { normalizeRole, ADMIN_ROLE, INSTRUCTOR_ROLE } from "@/shared/utils/rbac.utils";

const PAGE_SIZE = 10;
const EVENT_PAGE_SIZE = 20;

type SignalReviewAction =
  | { action: "start" }
  | { action: "note"; note: string }
  | { action: "complete"; result: AnomalyReviewResult; reason: string }
  | { action: "reopen"; reason: string };

function apiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as { message?: string; error?: string } | undefined;
    return body?.message || body?.error || (error.response?.status ? "HTTP " + error.response.status + " — request failed." : error.message);
  }
  return error instanceof Error ? error.message : "The Monitoring API request failed.";
}

function canAccessMonitoringDashboard(roles: string[]): boolean {
  const normalized = roles.map(normalizeRole);
  return normalized.includes(INSTRUCTOR_ROLE) || normalized.includes(ADMIN_ROLE);
}

function createRequestId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    return (character === "x" ? random : (random & 0x3) | 0x8).toString(16);
  });
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleString();
}

function SeverityBadge({ level }: { level: ViolationLevel | null }) {
  if (!level) return <span className="text-sm text-slate-400">—</span>;
  const style = level === "CRITICAL" ? "bg-rose-100 text-rose-800" : level === "HIGH" ? "bg-orange-100 text-orange-800" : level === "MEDIUM" ? "bg-amber-100 text-amber-800" : "bg-sky-100 text-sky-800";
  return <span className={"inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide " + style}>{level}</span>;
}

function StatCard({ label, value, icon: Icon, accent }: { label: string; value: number; icon: typeof ShieldAlert; accent: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{value}</p></div>
        <span className={"rounded-xl p-2.5 " + accent}><Icon className="h-5 w-5" /></span>
      </div>
    </div>
  );
}

export default function TeacherMonitoringDashboardPage() {
  const { assessmentId = "" } = useParams<{ assessmentId: string }>();
  const { user } = useAuth();
  const roles = user?.roles?.length ? user.roles : user?.role ? [user.role] : [];
  const canViewMonitoring = canAccessMonitoringDashboard(roles);
  const queryClient = useQueryClient();
  const [selectedSignalId, setSelectedSignalId] = useState<string | null>(null);
  const [signalPage, setSignalPage] = useState(0);
  const [eventPage, setEventPage] = useState(0);
  const [levelFilter, setLevelFilter] = useState<ViolationLevel | "">("");
  const [reviewFilter, setReviewFilter] = useState<AnomalyReviewStatus | "">("");
  const [decisionMessage, setDecisionMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [reviewMessage, setReviewMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [reviewReason, setReviewReason] = useState("");
  const [reviewOutcome, setReviewOutcome] = useState<AnomalyReviewResult>("SUBSTANTIATED");
  const [resultDecisionReason, setResultDecisionReason] = useState("");
  const [resultDecisionMessage, setResultDecisionMessage] = useState<{ text: string; error: boolean } | null>(null);

  const configQuery = useQuery({
    queryKey: ["monitoring-config-for-assessment", assessmentId],
    queryFn: async (): Promise<MonitoringConfigResponse | null> => {
      const response = await monitoringConfigApi.getAll({ assessmentId, page: 0, size: 20 });
      const config = response.content[0];
      return config ? monitoringConfigApi.getById(config.id) : null;
    },
    enabled: Boolean(assessmentId) && canViewMonitoring,
    staleTime: 30_000,
    retry: false,
  });

  const signalSummaryQuery = useQuery({
    queryKey: ["monitoring-signal-summary", assessmentId],
    queryFn: async () => {
      const [allSignals, pendingSignals] = await Promise.all([
        monitoringSessionApi.getAnomalySignals({ assessmentId, page: 0, size: 1 }),
        monitoringSessionApi.getAnomalySignals({ assessmentId, reviewStatus: "PENDING_REVIEW", page: 0, size: 1 }),
      ]);
      return { total: allSignals.totalElements, pending: pendingSignals.totalElements };
    },
    enabled: Boolean(assessmentId) && canViewMonitoring,
    refetchInterval: canViewMonitoring ? 8_000 : false,
    retry: false,
  });

  const signalsQuery = useQuery({
    queryKey: ["monitoring-signals", assessmentId, signalPage, levelFilter, reviewFilter],
    queryFn: () => monitoringSessionApi.getAnomalySignals({
      assessmentId,
      page: signalPage,
      size: PAGE_SIZE,
      level: levelFilter || undefined,
      reviewStatus: reviewFilter || undefined,
    }),
    enabled: Boolean(assessmentId) && canViewMonitoring,
    refetchInterval: canViewMonitoring ? 8_000 : false,
    retry: false,
  });

  const activeMonitoringSessionsQuery = useQuery({
    queryKey: ["active-monitoring-session-ids", assessmentId],
    queryFn: () => monitoringConfigApi.getActiveMonitoringSessionIds(assessmentId),
    enabled: Boolean(assessmentId) && canViewMonitoring,
    staleTime: 1_000,
    refetchInterval: canViewMonitoring ? 2_000 : false,
    retry: false,
  });

  const signalDetailQuery = useQuery({
    queryKey: ["monitoring-signal-detail", selectedSignalId],
    queryFn: () => monitoringSessionApi.getAnomalySignal(selectedSignalId as string),
    enabled: Boolean(selectedSignalId) && canViewMonitoring,
    retry: false,
  });
  const selectedSignalDetail: AnomalySignalDetail | null = signalDetailQuery.data ?? null;

  const monitoringSessionQuery = useQuery({
    queryKey: ["monitoring-attempt-session", selectedSignalDetail?.attemptId],
    queryFn: () => monitoringSessionApi.getMonitoringByAttempt(selectedSignalDetail!.attemptId),
    enabled: selectedSignalDetail !== null && canViewMonitoring,
    retry: false,
  });
  const monitoringSession = monitoringSessionQuery.data ?? null;

  const monitoringStatusQuery = useQuery({
    queryKey: ["monitoring-status", monitoringSession?.monitoringId],
    queryFn: () => monitoringSessionApi.getMonitoringStatus(monitoringSession!.monitoringId),
    enabled: monitoringSession !== null && canViewMonitoring,
    refetchInterval: monitoringSession ? 5_000 : false,
    retry: false,
  });

  const resultReviewQuery = useQuery({
    queryKey: ["attempt-result-review", selectedSignalDetail?.attemptId],
    queryFn: () => monitoringSessionApi.getAttemptResultReview(selectedSignalDetail!.attemptId),
    enabled: selectedSignalDetail !== null && canViewMonitoring,
    retry: false,
  });

  const eventsQuery = useQuery({
    queryKey: ["monitoring-events", monitoringSession?.monitoringId, eventPage],
    queryFn: () => monitoringSessionApi.getActivityEvents(monitoringSession!.monitoringId, eventPage, EVENT_PAGE_SIZE),
    enabled: monitoringSession !== null && canViewMonitoring,
    refetchInterval: monitoringSession ? 5_000 : false,
    retry: false,
  });

  const monitoringIds = useMemo(() => {
    const ids = [
      ...(activeMonitoringSessionsQuery.data ?? []),
      ...(signalsQuery.data?.content ?? []).map((signal) => signal.monitoringId),
    ];
    if (monitoringSession?.monitoringId) ids.push(monitoringSession.monitoringId);
    return [...new Set(ids)];
  }, [activeMonitoringSessionsQuery.data, monitoringSession, signalsQuery.data?.content]);

  const resumeMutation = useMutation({
    mutationFn: () => {
      if (!monitoringSession || monitoringStatusQuery.data?.status !== "PAUSED") {
        throw new Error("A paused Monitoring session is required before applying a resume decision.");
      }
      return monitoringSessionApi.postMonitoringDecision(monitoringSession.monitoringId, {
        requestId: createRequestId(),
        action: "RESUME",
        reason: "The supervisor reviewed the monitoring activity and allowed the student to continue.",
        decisionDetails: selectedSignalId ? { reviewedSignalIds: [selectedSignalId] } : {},
      });
    },
    onSuccess: async () => {
      setDecisionMessage({ text: "The student may continue. The updated session status will appear when the backend confirms it.", error: false });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["monitoring-signals", assessmentId] }),
        queryClient.invalidateQueries({ queryKey: ["monitoring-signal-summary", assessmentId] }),
        queryClient.invalidateQueries({ queryKey: ["monitoring-status", monitoringSession?.monitoringId] }),
        queryClient.invalidateQueries({ queryKey: ["monitoring-events", monitoringSession?.monitoringId] }),
      ]);
    },
    onError: (error: unknown) => setDecisionMessage({ text: apiErrorMessage(error), error: true }),
  });

  const signalReviewMutation = useMutation({
    mutationFn: (request: SignalReviewAction) => {
      if (!selectedSignalId) throw new Error("Select an anomaly signal before reviewing it.");
      switch (request.action) {
        case "start": return monitoringSessionApi.startAnomalyReview(selectedSignalId);
        case "note": return monitoringSessionApi.addAnomalyNote(selectedSignalId, request.note);
        case "complete": return monitoringSessionApi.completeAnomalyReview(selectedSignalId, request.result, request.reason);
        case "reopen": return monitoringSessionApi.reopenAnomalyReview(selectedSignalId, request.reason);
      }
    },
    onSuccess: async (_detail, request) => {
      const messages: Record<SignalReviewAction["action"], string> = {
        start: "Signal review started.",
        note: "Review note saved.",
        complete: "Signal review completed.",
        reopen: "Signal review reopened.",
      };
      setReviewMessage({ text: messages[request.action], error: false });
      setReviewNote("");
      setReviewReason("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["monitoring-signal-detail", selectedSignalId] }),
        queryClient.invalidateQueries({ queryKey: ["monitoring-signals", assessmentId] }),
        queryClient.invalidateQueries({ queryKey: ["monitoring-signal-summary", assessmentId] }),
        queryClient.invalidateQueries({ queryKey: ["attempt-result-review", selectedSignalDetail?.attemptId] }),
      ]);
    },
    onError: (error: unknown) => setReviewMessage({ text: apiErrorMessage(error), error: true }),
  });

  const resultDecisionMutation = useMutation({
    mutationFn: (decisionType: "APPROVE_RESULT" | "INVALIDATE_RESULT") => {
      const resultReview = resultReviewQuery.data;
      if (!selectedSignalDetail || !resultReview) throw new Error("Result review data is not available.");
      if (resultReview.attemptStatus !== "SUBMITTED" || resultReview.pendingSignalIds.length > 0
          || resultReview.reviewSignalIds.length === 0) {
        throw new Error("Result disposition is available only after submission and completion of all required signal reviews.");
      }
      if (!resultDecisionReason.trim()) throw new Error("Enter a reason for this result decision.");
      return monitoringSessionApi.postAttemptResultDecision(selectedSignalDetail.attemptId, {
        decisionType,
        reason: resultDecisionReason.trim(),
        decisionDetails: {},
        signalIds: resultReview.reviewSignalIds,
        requestId: createRequestId(),
      });
    },
    onSuccess: async (_response, decisionType) => {
      setResultDecisionMessage({
        text: decisionType === "APPROVE_RESULT" ? "Result approved." : "Result invalidated.",
        error: false,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["attempt-result-review", selectedSignalDetail?.attemptId] }),
        queryClient.invalidateQueries({ queryKey: ["monitoring-signals", assessmentId] }),
        queryClient.invalidateQueries({ queryKey: ["monitoring-signal-summary", assessmentId] }),
      ]);
    },
    onError: (error: unknown) => setResultDecisionMessage({ text: apiErrorMessage(error), error: true }),
  });

  const onAlert = useCallback((message: { monitoringId: string }) => {
    void queryClient.invalidateQueries({ queryKey: ["monitoring-signals", assessmentId] });
    void queryClient.invalidateQueries({ queryKey: ["monitoring-signal-summary", assessmentId] });
    void queryClient.invalidateQueries({ queryKey: ["monitoring-events", message.monitoringId] });
  }, [assessmentId, queryClient]);

  useMonitoringAlerts({
    token: user?.token,
    monitoringIds,
    enabled: canViewMonitoring && monitoringIds.length > 0,
    onAlert,
  });

  const pageCount = Math.max(signalsQuery.data?.totalPages ?? 0, 1);
  const eventPageCount = Math.max(eventsQuery.data?.totalPages ?? 0, 1);
  const currentEventIds = new Set(eventsQuery.data?.content.map((event) => event.eventId) ?? []);
  const detailSourceEventVisible = selectedSignalDetail?.sourceEventId ? currentEventIds.has(selectedSignalDetail.sourceEventId) : false;

  const changeLevel = (value: string) => {
    setLevelFilter(value as ViolationLevel | "");
    setSignalPage(0);
  };
  const changeReview = (value: string) => {
    setReviewFilter(value as AnomalyReviewStatus | "");
    setSignalPage(0);
  };

  const policy = configQuery.data ? {
    enabled: configQuery.data.enabled,
    pauseAtLevel: configQuery.data.pauseAtLevel,
    totalViolationLevelThresholds: configQuery.data.totalViolationLevelThresholds,
    incidentLevel: configQuery.data.incidentLevel,
    totalViolationThreshold: configQuery.data.totalViolationThreshold,
    configVersion: configQuery.data.configVersion,
    rules: configQuery.data.rules,
  } : null;

  const renderPolicyCard = () => (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Monitoring policy</p><h2 className="mt-1 font-semibold text-slate-900">Existing configuration</h2></div>
        <FileSearch className="h-5 w-5 text-indigo-600" />
      </div>
      {configQuery.isLoading && !policy ? <p className="mt-4 text-sm text-slate-500">Loading configuration…</p> : configQuery.error && !policy ? <p className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{apiErrorMessage(configQuery.error)}</p> : policy ? (
        <>
          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            <span className={"rounded-full px-2.5 py-1 font-semibold " + (policy.enabled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600")}>{policy.enabled ? "Enabled" : "Disabled"}</span>
            <span className="rounded-full bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700">Version {policy.configVersion}</span>
            {policy.totalViolationLevelThresholds && <span className="rounded-full bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">LOW {policy.totalViolationLevelThresholds.LOW} · MED {policy.totalViolationLevelThresholds.MEDIUM} · HIGH {policy.totalViolationLevelThresholds.HIGH} · CRIT {policy.totalViolationLevelThresholds.CRITICAL} Total Violations</span>}
            {!policy.totalViolationLevelThresholds && policy.incidentLevel && policy.totalViolationThreshold && <span className="rounded-full bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">{policy.incidentLevel} at {policy.totalViolationThreshold} Total Violations</span>}
            {policy.pauseAtLevel && <span className="rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">Pause at {policy.pauseAtLevel}</span>}
          </div>
          <div className="mt-4 space-y-3">
            {policy.rules.map((rule) => {
              const level = rule.parameters.level as string | undefined;
              const threshold = Number(rule.parameters.threshold);
              const thresholds = rule.parameters.levelThresholds as Record<string, number> | undefined;
              const thresholdSummary = policy.totalViolationLevelThresholds || policy.incidentLevel && policy.totalViolationThreshold
                ? rule.anomalyType === "AWAY_TOO_LONG"
                  ? `${Number(rule.parameters.awayDurationThresholdSeconds) || "—"} seconds before an away period counts as one violation`
                  : "Adds one to the shared Total Violations counter"
                : level && Number.isInteger(threshold) && threshold > 0
                ? `${level} at ${threshold} ${rule.anomalyType === "AWAY_TOO_LONG" ? "seconds" : "violations"}`
                : thresholds
                  ? "LOW " + thresholds.LOW + " · MED " + thresholds.MEDIUM + " · HIGH " + thresholds.HIGH + " · CRITICAL " + thresholds.CRITICAL
                  : "Thresholds are available in the configuration response.";
              return <div key={rule.id ?? rule.anomalyType} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold text-slate-800">{rule.anomalyType.replaceAll("_", " ")}</p><span className="text-[11px] font-semibold text-slate-500">{rule.enabled ? "Enabled" : "Disabled"}</span></div>
                <p className="mt-1 text-xs text-slate-500">{thresholdSummary}</p>
              </div>;
            })}
          </div>
        </>
      ) : <p className="mt-4 text-sm text-slate-500">No Monitoring Configuration was returned for this Assessment.</p>}
    </div>
  );

  return (
    <MainLayout pathName={{ teacher: "Teacher", assessments: "Assessments", monitoring: "Monitoring" }}>
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 pb-10">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-700">Assessment owner workspace</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Live Monitoring</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-500">Review backend activity and anomaly signals for this Assessment.</p>
            <p className="mt-2 break-all font-mono text-xs text-slate-400">Assessment ID · {assessmentId}</p>
          </div>
          <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 sm:inline-flex"><Radio className="h-3.5 w-3.5" />Live API</span>
        </header>

        {!canViewMonitoring ? (
          <InfoPanel title="Monitoring access required" message="Use an authenticated Teacher or Admin account with access to this Assessment." error />
        ) : (
          <>
            <section aria-label="Monitoring overview">
              {signalSummaryQuery.isLoading ? <p role="status" className="text-sm text-slate-500">Loading Monitoring summary…</p> : signalSummaryQuery.error ? <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{apiErrorMessage(signalSummaryQuery.error)}</p> : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <StatCard label="Total violations" value={signalSummaryQuery.data?.total ?? 0} icon={ShieldAlert} accent="bg-orange-50 text-orange-700" />
                  <StatCard label="Pending review" value={signalSummaryQuery.data?.pending ?? 0} icon={BellRing} accent="bg-rose-50 text-rose-700" />
                </div>
              )}
            </section>

            <section className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.75fr)]">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-amber-50 p-2.5 text-amber-700"><Activity className="h-5 w-5" /></div>
                  <div><h2 className="font-semibold text-slate-900">Attempt roster unavailable</h2><p className="mt-1 text-sm leading-6 text-slate-600">This service does not expose an Assessment-level Attempt roster yet. Session counts and student names will appear after the Attempt directory integration is available. Anomaly signals below are loaded directly from Monitoring APIs.</p></div>
                </div>
              </div>
              {renderPolicyCard()}
            </section>

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div><h2 className="font-semibold text-slate-900">Anomaly signals</h2><p className="mt-0.5 text-xs text-slate-500">Severity and review state come from the backend.</p></div>
                <div className="flex flex-wrap gap-2">
                  <select aria-label="Filter by severity" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700" onChange={(event) => changeLevel(event.target.value)} value={levelFilter}>
                    <option value="">All severities</option><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option><option value="CRITICAL">Critical</option>
                  </select>
                  <select aria-label="Filter by review status" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700" onChange={(event) => changeReview(event.target.value)} value={reviewFilter}>
                    <option value="">All review states</option><option value="PENDING_REVIEW">Pending review</option><option value="IN_REVIEW">In review</option><option value="REVIEWED">Reviewed</option>
                  </select>
                </div>
              </div>
              {signalsQuery.isLoading ? <p role="status" className="p-5 text-sm text-slate-500">Loading anomaly signals…</p> : signalsQuery.error ? <p role="alert" className="p-5 text-sm text-rose-800">{apiErrorMessage(signalsQuery.error)}</p> : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3 font-semibold">Attempt</th><th className="px-4 py-3 font-semibold">Anomaly</th><th className="px-4 py-3 font-semibold">Severity</th><th className="px-4 py-3 font-semibold">Detected</th><th className="px-4 py-3 font-semibold">Review</th><th className="px-5 py-3 text-right font-semibold">Evidence</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">
                      {(signalsQuery.data?.content ?? []).map((signal: AnomalySignalResponse) => <tr key={signal.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-4 font-mono text-xs text-slate-600">Attempt {signal.attemptId}</td>
                        <td className="px-4 py-4 text-slate-700">{signal.anomalyType === "FACE_MISMATCH" ? "Face Mismatch Detected" : signal.anomalyType.replaceAll("_", " ")}</td>
                        <td className="px-4 py-4"><SeverityBadge level={signal.currentLevel} /></td>
                        <td className="px-4 py-4 text-xs text-slate-600">{formatDate(signal.detectedAt)}</td>
                        <td className="px-4 py-4"><span className="text-xs font-medium text-slate-600">{signal.reviewStatus?.replaceAll("_", " ") ?? "Not required"}</span></td>
                        <td className="px-5 py-4 text-right"><Button size="sm" variant="outline" onClick={() => { setSelectedSignalId(signal.id); setEventPage(0); setDecisionMessage(null); setReviewMessage(null); setResultDecisionMessage(null); }}><FileSearch className="mr-1.5 h-3.5 w-3.5" />Details</Button></td>
                      </tr>)}
                      {signalsQuery.data?.content.length === 0 && <tr><td className="px-5 py-10 text-center text-sm text-slate-500" colSpan={6}>No anomaly signals match these filters.</td></tr>}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
                <span>{signalsQuery.data?.totalElements ?? 0} signals</span>
                <div className="flex items-center gap-2"><span>Page {signalPage + 1} of {pageCount}</span><Button size="icon" variant="outline" className="h-8 w-8" aria-label="Previous signal page" disabled={signalPage <= 0} onClick={() => setSignalPage((page) => Math.max(0, page - 1))}><ChevronLeft className="h-4 w-4" /></Button><Button size="icon" variant="outline" className="h-8 w-8" aria-label="Next signal page" disabled={signalPage + 1 >= pageCount} onClick={() => setSignalPage((page) => page + 1)}><ChevronRight className="h-4 w-4" /></Button></div>
              </div>
            </section>
          </>
        )}
      </div>

      <Dialog open={Boolean(selectedSignalId)} onOpenChange={(open) => { if (!open) setSelectedSignalId(null); }}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Signal evidence</DialogTitle>
            <DialogDescription>Signal details, evidence and review history returned by the Monitoring API.</DialogDescription>
          </DialogHeader>
          {signalDetailQuery.isLoading ? <p role="status" className="py-5 text-sm text-slate-500">Loading signal details…</p> : signalDetailQuery.error ? <p role="alert" className="rounded-lg bg-rose-50 p-4 text-sm text-rose-800">{apiErrorMessage(signalDetailQuery.error)}</p> : selectedSignalDetail ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2"><SeverityBadge level={selectedSignalDetail.currentLevel} /><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{selectedSignalDetail.anomalyType.replaceAll("_", " ")}</span><span className="text-xs text-slate-500">Detected {formatDate(selectedSignalDetail.detectedAt)}</span></div>
              <p className="text-sm leading-6 text-slate-700">{selectedSignalDetail.detectionReason}</p>
              {selectedSignalDetail.sourceEventId && <div className="rounded-lg border border-indigo-100 bg-indigo-50 p-3 text-xs text-indigo-900">Source event ID: <span className="font-mono">{selectedSignalDetail.sourceEventId}</span>{detailSourceEventVisible && <span className="ml-2 font-semibold">Visible in the current timeline page</span>}</div>}
              <div><h3 className="text-sm font-semibold text-slate-900">Evidence</h3>{selectedSignalDetail.evidence.length ? <div className="mt-2 space-y-2">{selectedSignalDetail.evidence.map((evidence) => <div key={evidence.id} className="rounded-xl border border-slate-200 p-3"><div className="flex justify-between gap-3"><span className="text-xs font-bold text-slate-700">{evidence.evidenceType.replaceAll("_", " ")}</span><span className="text-[11px] text-slate-500">{formatDate(evidence.recordedAt)}</span></div><pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-slate-50 p-3 text-[11px] text-slate-600">{JSON.stringify(evidence.evidenceSnapshot, null, 2)}</pre></div>)}</div> : <p className="mt-2 text-sm text-slate-500">No evidence was included in this response.</p>}</div>
              <div><h3 className="text-sm font-semibold text-slate-900">Review history</h3><p className="mt-1 text-sm text-slate-500">{selectedSignalDetail.history.length ? selectedSignalDetail.history.length + " recorded actions" : "No review history."}</p></div>

              <section aria-label="Signal review" className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-sm font-semibold text-slate-900">Signal review</h3><p className="mt-1 text-xs text-slate-500">Review actions are saved through the Monitoring API.</p></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{selectedSignalDetail.reviewStatus?.replaceAll("_", " ") ?? "Not required"}</span></div>
                {reviewMessage && <p role={reviewMessage.error ? "alert" : "status"} className={"mt-3 rounded-lg p-3 text-sm " + (reviewMessage.error ? "bg-rose-50 text-rose-800" : "bg-emerald-50 text-emerald-800")}>{reviewMessage.text}</p>}
                {selectedSignalDetail.reviewStatus === "PENDING_REVIEW" && <Button className="mt-3" size="sm" disabled={signalReviewMutation.isPending} onClick={() => signalReviewMutation.mutate({ action: "start" })}>{signalReviewMutation.isPending ? "Starting review…" : "Start signal review"}</Button>}
                {selectedSignalDetail.reviewStatus === "IN_REVIEW" && (
                  <div className="mt-4 space-y-3">
                    <label className="block text-xs font-semibold text-slate-700">Review note<textarea aria-label="Review note" maxLength={MONITORING_TEXT_LIMITS.reviewNote} className="mt-1 min-h-20 w-full rounded-lg border border-slate-200 p-3 text-sm font-normal" value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} /></label>
                    <Button size="sm" variant="outline" disabled={signalReviewMutation.isPending || !reviewNote.trim()} onClick={() => signalReviewMutation.mutate({ action: "note", note: reviewNote.trim() })}>Add review note</Button>
                    <label className="block text-xs font-semibold text-slate-700">Review outcome<select aria-label="Review outcome" className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal" value={reviewOutcome} onChange={(event) => setReviewOutcome(event.target.value as AnomalyReviewResult)}><option value="SUBSTANTIATED">Substantiated</option><option value="UNSUBSTANTIATED">Unsubstantiated</option></select></label>
                    <label className="block text-xs font-semibold text-slate-700">Review reason<textarea aria-label="Review reason" maxLength={MONITORING_TEXT_LIMITS.reviewReason} className="mt-1 min-h-20 w-full rounded-lg border border-slate-200 p-3 text-sm font-normal" value={reviewReason} onChange={(event) => setReviewReason(event.target.value)} /></label>
                    <Button size="sm" disabled={signalReviewMutation.isPending || !reviewReason.trim()} onClick={() => signalReviewMutation.mutate({ action: "complete", result: reviewOutcome, reason: reviewReason.trim() })}>Complete signal review</Button>
                  </div>
                )}
                {selectedSignalDetail.reviewStatus === "REVIEWED" && <div className="mt-3"><p className="text-sm text-slate-600">Outcome: {selectedSignalDetail.currentReviewResult?.replaceAll("_", " ") ?? "Recorded"}</p><label className="mt-3 block text-xs font-semibold text-slate-700">Reason to reopen<textarea aria-label="Reason to reopen review" maxLength={MONITORING_TEXT_LIMITS.reviewReason} className="mt-1 min-h-16 w-full rounded-lg border border-slate-200 p-3 text-sm font-normal" value={reviewReason} onChange={(event) => setReviewReason(event.target.value)} /></label><Button className="mt-2" size="sm" variant="outline" disabled={signalReviewMutation.isPending || !reviewReason.trim()} onClick={() => signalReviewMutation.mutate({ action: "reopen", reason: reviewReason.trim() })}>Reopen review</Button></div>}
                {!selectedSignalDetail.reviewStatus && <p className="mt-3 text-sm text-slate-500">This signal does not require review.</p>}
              </section>

              <section className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-sm font-semibold text-slate-900">Monitoring session</h3><p className="mt-1 font-mono text-xs text-slate-500">Attempt {selectedSignalDetail.attemptId}</p></div>{monitoringStatusQuery.data && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{monitoringStatusQuery.data.status}</span>}{monitoringStatusQuery.data?.status === "PAUSED" && <Button size="sm" className="bg-emerald-700 hover:bg-emerald-800" disabled={resumeMutation.isPending} onClick={() => resumeMutation.mutate()}><Play className="mr-1.5 h-4 w-4" />{resumeMutation.isPending ? "Applying decision…" : "Allow student to continue"}</Button>}</div>
                {decisionMessage && <p role="status" className={"mt-3 rounded-lg p-3 text-sm " + (decisionMessage.error ? "bg-rose-50 text-rose-800" : "bg-emerald-50 text-emerald-800")}>{decisionMessage.text}</p>}
                {monitoringSessionQuery.isLoading ? <p role="status" className="mt-3 text-sm text-slate-500">Loading session…</p> : monitoringSessionQuery.error ? <p role="alert" className="mt-3 text-sm text-rose-800">{apiErrorMessage(monitoringSessionQuery.error)}</p> : monitoringSession ? <div className="mt-3 grid gap-3 sm:grid-cols-3"><DetailCell label="Monitoring ID" value={monitoringSession.monitoringId} mono /><DetailCell label="Started at" value={formatDate(monitoringSession.startedAt)} /><DetailCell label="Backend status" value={monitoringStatusQuery.data?.status ?? monitoringSession.status} /></div> : null}
              </section>

              <section aria-label="Result disposition" className="rounded-xl border border-slate-200 p-4">
                <h3 className="text-sm font-semibold text-slate-900">Result disposition</h3>
                {resultDecisionMessage && <p role={resultDecisionMessage.error ? "alert" : "status"} className={"mt-3 rounded-lg p-3 text-sm " + (resultDecisionMessage.error ? "bg-rose-50 text-rose-800" : "bg-emerald-50 text-emerald-800")}>{resultDecisionMessage.text}</p>}
                {resultReviewQuery.isLoading ? <p role="status" className="mt-3 text-sm text-slate-500">Loading result review…</p> : resultReviewQuery.error ? <p role="alert" className="mt-3 text-sm text-rose-800">{apiErrorMessage(resultReviewQuery.error)}</p> : resultReviewQuery.data ? (
                  <div className="mt-3 space-y-3">
                    <p className="text-sm text-slate-600">Attempt status: {resultReviewQuery.data.attemptStatus} · Review status: {resultReviewQuery.data.resultReviewStatus.replaceAll("_", " ")}</p>
                    {resultReviewQuery.data.resultReviewStatus === "APPROVED" || resultReviewQuery.data.resultReviewStatus === "INVALIDATED" ? <p className="text-sm font-medium text-slate-700">A final result disposition has been recorded.</p> : resultReviewQuery.data.attemptStatus !== "SUBMITTED" ? <p className="text-sm text-slate-500">Result disposition becomes available after the Attempt is submitted.</p> : resultReviewQuery.data.pendingSignalIds.length > 0 ? <p className="text-sm text-amber-800">Complete all required signal reviews before making a result decision.</p> : resultReviewQuery.data.resultReviewStatus === "PENDING_REVIEW" && resultReviewQuery.data.reviewSignalIds.length > 0 ? (
                      <>
                        <label className="block text-xs font-semibold text-slate-700">Decision reason<textarea aria-label="Result decision reason" maxLength={MONITORING_TEXT_LIMITS.decisionReason} className="mt-1 min-h-20 w-full rounded-lg border border-slate-200 p-3 text-sm font-normal" value={resultDecisionReason} onChange={(event) => setResultDecisionReason(event.target.value)} /></label>
                        <div className="flex flex-wrap gap-2"><Button size="sm" disabled={resultDecisionMutation.isPending || !resultDecisionReason.trim()} onClick={() => resultDecisionMutation.mutate("APPROVE_RESULT")}>Approve result</Button><Button size="sm" variant="outline" disabled={resultDecisionMutation.isPending || !resultDecisionReason.trim()} onClick={() => resultDecisionMutation.mutate("INVALIDATE_RESULT")}>Invalidate result</Button></div>
                      </>
                    ) : <p className="text-sm text-slate-500">No final result decision is currently required.</p>}
                  </div>
                ) : null}
              </section>

              <section className="overflow-hidden rounded-xl border border-slate-200">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3"><div><h3 className="text-sm font-semibold text-slate-900">Activity event timeline</h3><p className="mt-0.5 text-xs text-slate-500">Chronological backend event history.</p></div><Activity className="h-5 w-5 text-indigo-600" /></div>
                {eventsQuery.error ? <p className="p-4 text-sm text-rose-800">{apiErrorMessage(eventsQuery.error)}</p> : eventsQuery.isLoading ? <p role="status" className="p-4 text-sm text-slate-500">Loading activity events…</p> : (eventsQuery.data?.content.length ?? 0) === 0 ? <p className="p-4 text-sm text-slate-500">No Activity Events have been recorded for this session.</p> : <ol className="space-y-0 px-4 py-2">{eventsQuery.data?.content.map((event, index) => <li key={event.eventId} className="relative flex gap-3 py-3">{index < (eventsQuery.data?.content.length ?? 0) - 1 && <span className="absolute bottom-0 left-[7px] top-7 w-px bg-slate-200" />}<span className="relative mt-1.5 h-3.5 w-3.5 shrink-0 rounded-full border-2 border-indigo-500 bg-white" /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold text-slate-800">{event.eventType.replaceAll("_", " ")}</p><time className="text-[11px] text-slate-500">{formatDate(event.occurredAt)}</time></div><p className="mt-1 truncate font-mono text-[11px] text-slate-400">{event.eventKey}</p>{event.payload && <p className="mt-1 text-xs text-slate-500">{String(event.payload.source ?? "Activity recorded")}{event.dataReliable === false ? " · data reliability limited" : ""}</p>}</div></li>)}</ol>}
                <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500"><span>{eventsQuery.data?.totalElements ?? 0} events</span><div className="flex items-center gap-2"><span>Page {eventPage + 1} of {eventPageCount}</span><Button size="icon" variant="outline" className="h-8 w-8" aria-label="Previous event page" disabled={eventPage <= 0} onClick={() => setEventPage((page) => Math.max(0, page - 1))}><ArrowUp className="h-3.5 w-3.5 -rotate-90" /></Button><Button size="icon" variant="outline" className="h-8 w-8" aria-label="Next event page" disabled={eventPage + 1 >= eventPageCount} onClick={() => setEventPage((page) => page + 1)}><ArrowDown className="h-3.5 w-3.5 rotate-[-90deg]" /></Button></div></div>
              </section>
            </div>
          ) : <p className="py-5 text-sm text-slate-500">Select a signal to view its evidence.</p>}
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}

function InfoPanel({ title, message, error = false }: { title: string; message: string; error?: boolean }) {
  return <div className={"rounded-2xl border p-6 " + (error ? "border-rose-200 bg-rose-50" : "border-slate-200 bg-white")}><h2 className={"font-semibold " + (error ? "text-rose-900" : "text-slate-900")}>{title}</h2><p className={"mt-2 text-sm leading-6 " + (error ? "text-rose-800" : "text-slate-600")}>{message}</p></div>;
}

function DetailCell({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return <div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className={"mt-1 truncate text-sm font-medium text-slate-800 " + (mono ? "font-mono text-xs" : "")}>{value}</p></div>;
}
