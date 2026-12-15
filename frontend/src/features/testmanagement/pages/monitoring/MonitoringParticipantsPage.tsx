import { monitoringConfigApi } from "@/features/testmanagement/api/monitoring-config.api";
import type { MonitoringAssessmentSummary } from "@/features/testmanagement/types";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Alert, AlertDescription } from "@/shared/components/ui/alert";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardFooter } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BellRing, ChevronLeft, ChevronRight, Eye, Flag, Search, Users, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@/shared/auth/context/AuthContext";
import { useMonitoringAlerts } from "@/features/testmanagement/hooks/useMonitoringAlerts";
import type { MonitoringAlertMessage } from "@/features/testmanagement/types/monitoring-session";

const PAGE_SIZE = 8;

function requestErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (error as { response?: { data?: { message?: string }; status?: number } }).response;
    return response?.data?.message || (response?.status ? `HTTP ${response.status} — request failed.` : "The request failed.");
  }
  return error instanceof Error ? error.message : "The Monitoring request failed.";
}

function participantStatusLabel(status: string) {
  if (status === "IN_PROGRESS") return "In Progress";
  if (status === "PAUSED") return "Paused";
  if (status === "COMPLETED") return "Completed";
  if (status === "NOT_STARTED") return "Not Started";
  return "Unknown";
}

function participantStatusClass(status: string) {
  if (status === "IN_PROGRESS") return "rounded-md border-emerald-200 bg-emerald-50 text-emerald-800";
  if (status === "PAUSED") return "rounded-md border-red-300 bg-red-100 text-red-800";
  if (status === "COMPLETED") return "rounded-md border-blue-200 bg-blue-50 text-blue-800";
  if (status === "NOT_STARTED") return "rounded-md border-slate-200 bg-slate-100 text-slate-700";
  return "rounded-md border-amber-200 bg-amber-50 text-amber-800";
}

function incidentLevelClass(level: string) {
  if (level === "LOW") return "rounded-md border-emerald-200 bg-emerald-50 text-emerald-800";
  if (level === "MEDIUM") return "rounded-md border-amber-200 bg-amber-50 text-amber-800";
  if (level === "HIGH") return "rounded-md border-orange-200 bg-orange-50 text-orange-800";
  if (level === "CRITICAL") return "rounded-md border-red-200 bg-red-50 text-red-800";
  return "rounded-md border-slate-200 bg-slate-100 text-slate-700";
}

function initials(fullName: string) {
  return fullName.trim().split(/\s+/).slice(-2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "?";
}

function assessmentStatusLabel(assessment?: MonitoringAssessmentSummary) {
  if (!assessment) return "Assessment";
  return assessment.status === "PUBLISHED"
    ? "Open"
    : assessment.status.charAt(0) + assessment.status.slice(1).toLowerCase();
}

export default function MonitoringParticipantsPage() {
  const { assessmentId = "" } = useParams<{ assessmentId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(0);
  const [liveAlert, setLiveAlert] = useState<MonitoringAlertMessage | null>(null);
  const lastAlertId = useRef<string | null>(null);
  const refreshTimer = useRef<number | null>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [search]);

  const assessmentsQuery = useQuery({
    queryKey: ["live-monitoring-assessments", "visible"],
    queryFn: () => monitoringConfigApi.getVisibleAssessments(),
    staleTime: 30_000,
    retry: false,
  });
  const activeMonitoringSessionsQuery = useQuery({
    queryKey: ["active-monitoring-session-ids", assessmentId],
    queryFn: () => monitoringConfigApi.getActiveMonitoringSessionIds(assessmentId),
    enabled: Boolean(assessmentId),
    staleTime: 1_000,
    refetchInterval: 10_000,
    retry: false,
  });
  const participantsOverviewQuery = useQuery({
    queryKey: ["monitoring-participants-overview", assessmentId, debouncedSearch],
    queryFn: () => monitoringConfigApi.getParticipantsOverview(assessmentId, debouncedSearch),
    enabled: Boolean(assessmentId),
    staleTime: 30_000,
    refetchInterval: 30_000,
    retry: false,
  });

  const assessment = useMemo(
    () => assessmentsQuery.data?.find((item) => item.id === assessmentId),
    [assessmentId, assessmentsQuery.data],
  );
  const filteredParticipants = useMemo(() => participantsOverviewQuery.data?.participants ?? [], [participantsOverviewQuery.data]);
  const filteredDisqualifiedParticipants = useMemo(
    () => participantsOverviewQuery.data?.disqualifiedParticipants ?? [],
    [participantsOverviewQuery.data],
  );

  const totalPages = Math.max(1, Math.ceil(filteredParticipants.length / PAGE_SIZE));
  const visibleParticipants = filteredParticipants.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const isLoading = assessmentsQuery.isLoading || participantsOverviewQuery.isLoading;
  const requestError = participantsOverviewQuery.error ?? activeMonitoringSessionsQuery.error ?? assessmentsQuery.error;

  const refresh = () => {
    void Promise.all([
      assessmentsQuery.refetch(),
      activeMonitoringSessionsQuery.refetch(),
      participantsOverviewQuery.refetch(),
    ]);
  };

  const onAlert = useCallback((message: MonitoringAlertMessage) => {
    if (message.eventType === "SIGNAL_DETECTED" && lastAlertId.current !== message.alertId) {
      lastAlertId.current = message.alertId;
      setLiveAlert(message);
    } else if (message.eventType === "SNAPSHOT") {
      const latestSignal = [...message.signals].sort(
        (left, right) => Date.parse(right.timestamp) - Date.parse(left.timestamp),
      )[0];
      if (latestSignal && Date.now() - Date.parse(latestSignal.timestamp) <= 15_000
          && lastAlertId.current !== latestSignal.signalId) {
        lastAlertId.current = latestSignal.signalId;
        setLiveAlert({
          ...message,
          alertId: latestSignal.signalId,
          eventType: "SIGNAL_DETECTED",
          signalId: latestSignal.signalId,
          anomalyType: latestSignal.anomalyType,
          level: latestSignal.level,
          count: latestSignal.count,
          timestamp: latestSignal.timestamp,
          reason: latestSignal.reason,
          reviewStatus: latestSignal.reviewStatus,
        });
      }
    }
    if (message.eventType !== "SNAPSHOT") {
      if (refreshTimer.current !== null) window.clearTimeout(refreshTimer.current);
      refreshTimer.current = window.setTimeout(() => {
        void queryClient.invalidateQueries({ queryKey: ["monitoring-participants-overview", assessmentId] });
        refreshTimer.current = null;
      }, 300);
    }
    if (message.eventType === "ATTEMPT_STATUS_CHANGED") {
      void queryClient.invalidateQueries({ queryKey: ["active-monitoring-session-ids", assessmentId] });
    }
  }, [assessmentId, queryClient]);

  useEffect(() => () => {
    if (refreshTimer.current !== null) window.clearTimeout(refreshTimer.current);
  }, []);

  const monitoringIds = activeMonitoringSessionsQuery.data ?? [];
  useMonitoringAlerts({
    token: user?.token,
    monitoringIds,
    enabled: Boolean(user?.token) && monitoringIds.length > 0,
    onAlert,
  });

  const alertParticipant = liveAlert
    ? (participantsOverviewQuery.data?.participants ?? []).find((participant) => participant.flags?.some(
        (flag) => flag.monitoringId === liveAlert.monitoringId,
      ))
    : undefined;

  return (
    <MainLayout
      breadcrumbs={[
        { label: "Monitoring", href: "/monitoring-configs" },
        { label: "Live Monitoring", href: `/teacher/assessments/${assessmentId}/monitoring` },
      ]}
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 pb-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Button type="button" variant="outline" size="icon" aria-label="Back to Live Monitoring" onClick={() => navigate("/live-monitoring")}>
              <ArrowLeft />
            </Button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-2xl font-semibold tracking-tight">{assessment?.title ?? "Assessment participants"}</h1>
                {assessment && assessment.status !== "PUBLISHED" && (
                  <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800">{assessmentStatusLabel(assessment)}</Badge>
                )}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">Participants currently in progress with recorded violations.</p>
            </div>
          </div>
        </header>

        {liveAlert && (
          <div className="flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-red-950 shadow-sm" role="alert">
            <BellRing className="mt-0.5 size-5 shrink-0 text-red-700" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Live violation detected</p>
              <p className="mt-1 text-sm">
                {alertParticipant?.fullName ?? "A candidate"} · {liveAlert.anomalyType === "FACE_MISMATCH" ? "Face Mismatch Detected" : liveAlert.anomalyType?.replaceAll("_", " ") ?? "Monitoring alert"}
                {liveAlert.level ? ` · ${liveAlert.level}` : ""}
              </p>
              {liveAlert.reason && <p className="mt-1 text-sm text-red-800">{liveAlert.reason}</p>}
              <p className="mt-1 text-xs text-red-700">{new Date(liveAlert.timestamp).toLocaleTimeString()}</p>
            </div>
            <button type="button" className="rounded p-1 text-red-700 hover:bg-red-100" aria-label="Dismiss live alert" onClick={() => setLiveAlert(null)}>
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {requestError && (
          <Alert variant="destructive">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>{requestErrorMessage(requestError)}</span>
              <Button type="button" variant="outline" onClick={refresh}>Retry</Button>
            </AlertDescription>
          </Alert>
        )}

        <Card className="gap-0 overflow-hidden rounded-2xl py-0">
          <div className="border-b bg-slate-100 p-4">
            <div className="relative min-w-0">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-600" />
              <Input
                value={search}
                maxLength={50}
                onChange={(event) => { setSearch(event.target.value.slice(0, 50)); setPage(0); }}
                placeholder="Search by candidate name or email..."
                aria-label="Search candidates"
                className="border-slate-300 pl-9 pr-16 placeholder:text-slate-500"
              />
              <span aria-live="polite" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-700">
                {search.length}/50
              </span>
            </div>
          </div>
          <CardContent className="overflow-x-auto p-0">
            <Table className="min-w-[900px]">
              <TableHeader className="bg-muted/50 text-xs font-semibold text-muted-foreground">
                <TableRow className="hover:bg-muted/50">
                  <TableHead className="w-12 px-4 py-3.5 text-center">No.</TableHead>
                  <TableHead className="px-4 py-3.5">User</TableHead>
                  <TableHead className="px-4 py-3.5">Incident Level</TableHead>
                  <TableHead className="px-4 py-3.5">Session Details</TableHead>
                  <TableHead className="px-4 py-3.5">Status</TableHead>
                  <TableHead className="px-4 py-3.5 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? Array.from({ length: 5 }, (_, index) => (
                  <TableRow key={index}>
                    <TableCell colSpan={6} className="px-4 py-3"><Skeleton className="h-8 w-full" /></TableCell>
                  </TableRow>
                )) : visibleParticipants.map((participant, index) => (
                  <TableRow
                    key={participant.id}
                    className={`align-middle ${participant.thresholdPause ? "bg-red-200 hover:bg-red-300" : "hover:bg-muted/30"}`}
                  >
                    <TableCell className="px-4 py-4 text-center font-medium text-muted-foreground">{page * PAGE_SIZE + index + 1}</TableCell>
                    <TableCell className="px-4 py-4">
                      <div className="flex min-w-[220px] items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-800">{initials(participant.fullName)}</span>
                        <div className="min-w-0"><p className="truncate font-semibold text-foreground">{participant.fullName}</p><p className="truncate text-xs text-muted-foreground">{participant.email}</p></div>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-4">
                      {participant.incidentLevel
                        ? <Badge variant="outline" className={incidentLevelClass(participant.incidentLevel)}>{participant.incidentLevel}</Badge>
                        : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className="px-4 py-4 text-sm text-primary">{participant.sessionDetails || "—"}</TableCell>
                    <TableCell className="px-4 py-4">
                      <div className="flex flex-col items-start gap-1">
                        <Badge variant="outline" className={participantStatusClass(participant.status)}>{participantStatusLabel(participant.status)}</Badge>
                        {participant.resumed && <Badge variant="outline" className="rounded-md border-blue-200 bg-blue-50 text-blue-700"><Flag className="mr-1 size-3.5" />Resumed</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-4 text-right"><Button type="button" variant="outline" size="sm" onClick={() => navigate(`/teacher/assessments/${assessmentId}/monitoring/participants/${participant.id}`)}><Eye />View Details</Button></TableCell>
                  </TableRow>
                ))}
                {!isLoading && !requestError && visibleParticipants.length === 0 && (
                  <TableRow><TableCell colSpan={6} className="px-5 py-14 text-center text-sm text-muted-foreground"><Users className="mx-auto mb-2 size-5" />No participants match these filters.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
          <CardFooter className="flex-wrap justify-between gap-3 border-t px-5 py-3 text-xs text-muted-foreground">
            <span>{filteredParticipants.length === 0 ? "Showing 0 participants" : `Showing ${page * PAGE_SIZE + 1}–${Math.min((page + 1) * PAGE_SIZE, filteredParticipants.length)} of ${filteredParticipants.length} participants`}</span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="icon" aria-label="Previous page" disabled={page === 0} onClick={() => setPage((current) => Math.max(0, current - 1))}><ChevronLeft /></Button>
              <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-md bg-primary px-2 font-semibold text-primary-foreground">{page + 1}</span>
              <Button type="button" variant="outline" size="icon" aria-label="Next page" disabled={page + 1 >= totalPages} onClick={() => setPage((current) => Math.min(totalPages - 1, current + 1))}><ChevronRight /></Button>
            </div>
          </CardFooter>
        </Card>

        {filteredDisqualifiedParticipants.length > 0 && (
          <Card className="overflow-hidden rounded-2xl border-red-200">
            <div className="border-b bg-red-50 px-5 py-4">
              <h2 className="font-semibold text-red-900">Disqualified Participants</h2>
              <p className="mt-1 text-sm text-red-800">These attempts were submitted after a teacher disqualified the participant.</p>
            </div>
            <CardContent className="overflow-x-auto p-0">
              <Table className="min-w-[760px]">
                <TableHeader className="bg-muted/50 text-xs font-semibold text-muted-foreground">
                  <TableRow className="hover:bg-muted/50">
                    <TableHead className="w-12 px-4 py-3.5 text-center">No.</TableHead>
                    <TableHead className="px-4 py-3.5">User</TableHead>
                    <TableHead className="px-4 py-3.5">Incident Level</TableHead>
                    <TableHead className="px-4 py-3.5">Session Details</TableHead>
                    <TableHead className="px-4 py-3.5">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDisqualifiedParticipants.map((participant, index) => (
                    <TableRow key={participant.id} className="bg-red-50/60">
                      <TableCell className="px-4 py-4 text-center font-medium text-muted-foreground">{index + 1}</TableCell>
                      <TableCell className="px-4 py-4">
                        <div className="flex min-w-[220px] items-center gap-3">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-red-100 text-xs font-semibold text-red-800">{initials(participant.fullName)}</span>
                          <div className="min-w-0"><p className="truncate font-semibold text-foreground">{participant.fullName}</p><p className="truncate text-xs text-muted-foreground">{participant.email}</p></div>
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-4">
                        {participant.incidentLevel
                          ? <Badge variant="outline" className={incidentLevelClass(participant.incidentLevel)}>{participant.incidentLevel}</Badge>
                          : <span className="text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell className="px-4 py-4 text-sm text-primary">{participant.sessionDetails || "—"}</TableCell>
                      <TableCell className="px-4 py-4"><Badge variant="outline" className="rounded-md border-red-300 bg-red-100 text-red-800">Disqualified · Submitted</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
            <CardFooter className="border-t px-5 py-3 text-xs text-muted-foreground">
              Showing {filteredDisqualifiedParticipants.length} disqualified {filteredDisqualifiedParticipants.length === 1 ? "participant" : "participants"}
            </CardFooter>
          </Card>
        )}
      </div>

    </MainLayout>
  );
}
