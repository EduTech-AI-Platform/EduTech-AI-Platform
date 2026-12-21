import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Ban,
  FileText,
  Flag,
  Monitor,
  Pause,
  Play,
  UserRound,
} from "lucide-react";
import { monitoringConfigApi } from "@/features/testmanagement/api/monitoring-config.api";
import monitoringSessionApi from "@/features/testmanagement/api/monitoring-session.api";
import type {
  MonitoringParticipantSummary,
  ViolationHistoryEntry,
} from "@/features/testmanagement/types/monitoring-session";
import type { ViolationLevel } from "@/features/testmanagement/types/monitoring_config";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Alert, AlertDescription } from "@/shared/components/ui/alert";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Textarea } from "@/shared/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";

type DecisionAction = "RESUME" | "DISQUALIFY";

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

function createRequestId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    return (character === "x" ? random : (random & 0x3) | 0x8).toString(16);
  });
}

function initials(fullName: string) {
  return fullName.trim().split(/\s+/).slice(-2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "?";
}

function formatTime(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function eventLabel(anomalyType: string) {
  return anomalyType.toLocaleLowerCase().split("_").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

function levelClass(level: ViolationLevel) {
  if (level === "CRITICAL" || level === "HIGH") return "border-red-200 bg-red-50 text-red-700";
  if (level === "MEDIUM") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-emerald-200 bg-emerald-50 text-emerald-700";
}

function IncidentBadge({ level }: { level: ViolationLevel }) {
  const dotClass = level === "CRITICAL" || level === "HIGH"
    ? "bg-red-600"
    : level === "MEDIUM" ? "bg-amber-500" : "bg-emerald-600";

  return (
    <Badge variant="outline" className={`rounded-md px-2.5 py-1 font-medium ${levelClass(level)}`}>
      <span className={`mr-1.5 size-2 rounded-full ${dotClass}`} />{level}
    </Badge>
  );
}

function FlagSummary({
  label,
  value,
  tone,
  icon: Icon,
  dotClass,
}: {
  label: string;
  value: string;
  tone: string;
  icon?: typeof Flag;
  dotClass?: string;
}) {
  return (
    <Card className="rounded-lg">
      <CardContent className="flex min-h-[82px] items-center gap-3 p-4">
        <span className={`flex size-11 shrink-0 items-center justify-center rounded-lg ${tone}`}>
          {dotClass ? <span className={`size-4 rounded-full ${dotClass}`} /> : Icon ? <Icon className="size-6" /> : null}
        </span>
        <div><p className="text-lg font-semibold leading-none">{value}</p><p className="mt-1 text-xs text-muted-foreground">{label}</p></div>
      </CardContent>
    </Card>
  );
}

function ViolationHistory({ violations }: { violations: ViolationHistoryEntry[] }) {
  return (
    <Card className="overflow-hidden rounded-lg">
      <CardContent className="p-3 sm:p-4">
        <div className="overflow-x-auto rounded-lg border">
          <Table className="min-w-[700px]">
            <TableHeader className="bg-muted/50 text-xs font-semibold text-muted-foreground">
              <TableRow className="hover:bg-muted/50">
                <TableHead className="w-12 px-4 py-3">No.</TableHead>
                <TableHead className="px-4 py-3">Time</TableHead>
                <TableHead className="px-4 py-3">Event</TableHead>
                <TableHead className="px-4 py-3">Question</TableHead>
                <TableHead className="px-4 py-3">Incident Level</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {violations.length ? violations.map((violation, index) => (
                <TableRow key={violation.id}>
                  <TableCell className="px-4 py-3">{index + 1}</TableCell>
                  <TableCell className="whitespace-nowrap px-4 py-3">{formatTime(violation.occurredAt)}</TableCell>
                  <TableCell className="px-4 py-3"><span className="inline-flex items-center gap-2"><Monitor className="size-4 text-muted-foreground" />{eventLabel(violation.anomalyType)}</span></TableCell>
                  <TableCell className="px-4 py-3">{violation.questionId == null ? "—" : `Q${violation.questionId}`}</TableCell>
                  <TableCell className="px-4 py-3"><IncidentBadge level={violation.incidentLevel} /></TableCell>
                </TableRow>
              )) : (
                <TableRow>
                  <TableCell colSpan={5} className="h-32 text-center text-sm text-muted-foreground">
                    No violations have been recorded for this participant yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3 pt-4 text-xs text-muted-foreground">
          <span>Showing {violations.length} {violations.length === 1 ? "violation" : "violations"}</span>
        </div>
      </CardContent>
    </Card>
  );
}

function TeacherEvaluation({
  note,
  setNote,
  isPending,
  message,
  onDecision,
}: {
  note: string;
  setNote: (value: string) => void;
  isPending: boolean;
  message: { text: string; error: boolean } | null;
  onDecision: (action: DecisionAction) => void;
}) {
  return (
    <Card className="h-fit rounded-lg">
      <CardContent className="space-y-4 p-4 sm:p-5">
        <h2 className="flex items-center gap-3 text-lg font-semibold"><FileText className="size-6 text-primary" />Teacher Evaluation</h2>
        <div className="border-t pt-4">
          <label htmlFor="teacher-evaluation-notes" className="text-sm font-medium">Review Notes</label>
          <Textarea
            id="teacher-evaluation-notes"
            value={note}
            onChange={(event) => setNote(event.target.value.slice(0, 500))}
            placeholder="Add your evaluation notes here... (e.g. context, student behavior, final decision)"
            maxLength={500}
            required
            aria-required="true"
            disabled={isPending}
            rows={6}
            className="mt-2 min-h-32 resize-y rounded-md"
          />
          <p className="mt-1 text-right text-xs text-muted-foreground">{note.length} / 500</p>
          {!note.trim() && <p className="mt-1 text-xs text-amber-700">A review note is required before submitting a decision.</p>}
        </div>
        {message && (
          <Alert variant={message.error ? "destructive" : "default"}>
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        )}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="button" variant="outline" className="flex-1 border-primary text-primary hover:bg-primary/5" disabled={isPending || !note.trim()} onClick={() => onDecision("RESUME")}>
            <Play className="size-4 fill-current" />Resume Exam
          </Button>
          <Button type="button" variant="destructive" className="flex-1" disabled={isPending || !note.trim()} onClick={() => onDecision("DISQUALIFY")}>
            <Ban className="size-4" />Disqualify
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function MonitoringParticipantDetailsPage() {
  const { assessmentId = "", participantId = "" } = useParams<{ assessmentId: string; participantId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [reviewNote, setReviewNote] = useState("");
  const [disqualifyDialogOpen, setDisqualifyDialogOpen] = useState(false);
  const [decisionMessage, setDecisionMessage] = useState<{ text: string; error: boolean } | null>(null);
  const participantQuery = useQuery({
    queryKey: ["monitoring-participants", assessmentId, "api"],
    queryFn: () => monitoringConfigApi.getParticipants(assessmentId),
    select: (participants) => participants.find((participant) => participant.id === participantId),
    enabled: Boolean(assessmentId && participantId),
    staleTime: 15_000,
    retry: false,
  });
  const participant: MonitoringParticipantSummary | undefined = participantQuery.data;
  const thresholdPause = participant?.thresholdPause ?? null;
  const flags = thresholdPause?.flags ?? participant?.flags ?? [];
  const violationHistory = participant?.violationHistory ?? [];
  const flagCounts = thresholdPause?.counts ?? participant?.flagCounts ?? null;
  const isPaused = participant?.status === "PAUSED";
  const hasViolations = (participant?.totalViolations ?? 0) > 0 || flags.length > 0;
  const monitoringId = thresholdPause?.monitoringId ?? flags[0]?.monitoringId;
  const attemptId = thresholdPause?.attemptId ?? flags[0]?.attemptId;
  const fullName = participant?.fullName ?? "Participant details";
  const decisionMutation = useMutation({
    mutationFn: (action: DecisionAction) => {
      if (!isPaused) throw new Error("The backend has not confirmed that this exam is paused.");
      const note = reviewNote.trim();
      if (!note) throw new Error("A review note is required before submitting a decision.");
      if (!monitoringId || attemptId == null) throw new Error("Monitoring session details are unavailable for this participant.");
      return monitoringSessionApi.postMonitoringDecision(monitoringId, {
        requestId: createRequestId(),
        action,
        reason: note,
        decisionDetails: {
          participantId,
          attemptId,
          thresholdLevel: thresholdPause?.level ?? participant?.incidentLevel ?? null,
          reviewedSignalIds: flags.map((signal) => signal.id),
          teacherEvaluation: note,
        },
      });
    },
    onSuccess: async (_response, action) => {
      if (action === "DISQUALIFY") setDisqualifyDialogOpen(false);
      setDecisionMessage({
        text: action === "RESUME" ? "Resume decision submitted." : "Attempt disqualified and submitted.",
        error: false,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["monitoring-participants", assessmentId] }),
        ...(action === "DISQUALIFY"
          ? [queryClient.invalidateQueries({ queryKey: ["monitoring-disqualified-participants", assessmentId] })]
          : []),
      ]);
      if (action === "RESUME" || action === "DISQUALIFY") {
        navigate(`/teacher/assessments/${assessmentId}/monitoring`);
      }
    },
    onError: (error: unknown, action) => {
      if (action === "DISQUALIFY") setDisqualifyDialogOpen(false);
      setDecisionMessage({ text: requestErrorMessage(error), error: true });
    },
  });
  const pauseMutation = useMutation({
    mutationFn: () => {
      if (!hasViolations || !monitoringId || attemptId == null) {
        throw new Error("Monitoring session details are unavailable for this participant.");
      }
      return monitoringSessionApi.postMonitoringDecision(monitoringId, {
        requestId: createRequestId(),
        action: "PAUSE",
        reason: "Teacher paused the exam to review recorded violations.",
        decisionDetails: {
          source: "TEACHER_REVIEW",
          participantId,
          attemptId,
          reviewedSignalIds: flags.map((signal) => signal.id),
        },
      });
    },
    onSuccess: async () => {
      setDecisionMessage({ text: "Pause request submitted. Waiting for the server to confirm the paused status…", error: false });
      await queryClient.invalidateQueries({ queryKey: ["monitoring-participants", assessmentId] });
    },
    onError: (error: unknown) => setDecisionMessage({ text: requestErrorMessage(error), error: true }),
  });

  return (
    <MainLayout
      breadcrumbs={[
        { label: "Monitoring", href: "/monitoring-configs" },
        { label: "Live Monitoring", href: `/teacher/assessments/${assessmentId}/monitoring` },
        { label: participant?.fullName ?? "Participant Details", href: `/teacher/assessments/${assessmentId}/monitoring/participants/${participantId}` },
      ]}
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 pb-8">
        <header className="flex flex-wrap items-center justify-between gap-4 px-2 py-2">
          <div className="flex min-w-0 items-center gap-4">
            <Button type="button" variant="outline" size="icon" aria-label="Back to participants" onClick={() => navigate(`/teacher/assessments/${assessmentId}/monitoring`)}>
              <ArrowLeft />
            </Button>
            {participantQuery.isLoading ? (
              <Skeleton className="size-12 rounded-full" />
            ) : participant ? (
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold text-blue-800">{initials(participant.fullName)}</span>
            ) : (
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-slate-100 text-muted-foreground"><UserRound className="size-5" /></span>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">{fullName}</h1>
              {participant && <p className="mt-1 truncate text-sm text-muted-foreground">{participant.email}</p>}
            </div>
          </div>
          {participant && !isPaused && (
            <Badge variant="outline" className="rounded-md border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-800">
              <span className="mr-1.5 size-2 rounded-full bg-emerald-600" />
              {participantStatusLabel(participant.status)}
            </Badge>
          )}
        </header>

        {participantQuery.error && (
          <Alert variant="destructive"><AlertDescription>{requestErrorMessage(participantQuery.error)}</AlertDescription></Alert>
        )}

        {participantQuery.isLoading ? (
          <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-[82px] rounded-lg" />)}</div><Card className="rounded-lg"><CardContent className="space-y-4 p-5"><Skeleton className="h-10 w-full" /><Skeleton className="h-48 w-full" /></CardContent></Card></div>
        ) : participant ? (
          <>
            <section aria-label="Flag summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <FlagSummary label="Total Violations" value={participant ? String(participant.totalViolations) : "—"} tone="bg-blue-50 text-blue-600" icon={Flag} />
              <FlagSummary label="High Level" value={flagCounts ? String(flagCounts.high) : "—"} tone="bg-red-50" dotClass="bg-red-600" />
              <FlagSummary label="Medium Level" value={flagCounts ? String(flagCounts.medium) : "—"} tone="bg-amber-50" dotClass="bg-amber-500" />
              <FlagSummary label="Low Level" value={flagCounts ? String(flagCounts.low) : "—"} tone="bg-emerald-50" dotClass="bg-emerald-600" />
            </section>

            <div className={hasViolations ? "grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(19rem,0.8fr)]" : "block"}>
              <section className="space-y-3">
                {hasViolations && <h2 className="flex items-center gap-2 px-1 text-lg font-semibold"><FileText className="size-5 text-primary" />Violation History</h2>}
                <ViolationHistory violations={violationHistory} />
              </section>
              {hasViolations && isPaused && (
                <TeacherEvaluation
                  note={reviewNote}
                  setNote={setReviewNote}
                  isPending={decisionMutation.isPending}
                  message={decisionMessage}
                  onDecision={(action) => {
                    setDecisionMessage(null);
                    if (action === "DISQUALIFY") setDisqualifyDialogOpen(true);
                    else decisionMutation.mutate(action);
                  }}
                />
              )}
              {hasViolations && !isPaused && (
                <div className="flex flex-col items-center gap-3 pt-2 xl:pt-0">
                  <Button
                    type="button"
                    className="w-full rounded-none bg-red-800 text-white hover:bg-red-900"
                    disabled={pauseMutation.isPending || decisionMutation.isPending}
                    onClick={() => { setDecisionMessage(null); pauseMutation.mutate(); }}
                  >
                    <Pause className="size-4" />{pauseMutation.isPending ? "Pausing exam…" : "Pause Exam"}
                  </Button>
                  {decisionMessage && (
                    <Alert variant={decisionMessage.error ? "destructive" : "default"}>
                      <AlertDescription>{decisionMessage.text}</AlertDescription>
                    </Alert>
                  )}
                </div>
              )}
            </div>
          </>
        ) : !participantQuery.error && !participantQuery.isLoading ? (
          <Alert><AlertDescription>The participant was not found in the assessment roster.</AlertDescription></Alert>
        ) : null}
      </div>
      <Dialog
        open={disqualifyDialogOpen}
        onOpenChange={(open) => { if (!decisionMutation.isPending) setDisqualifyDialogOpen(open); }}
      >
        <DialogContent showCloseButton={!decisionMutation.isPending}>
          <DialogHeader>
            <DialogTitle>Disqualify this participant?</DialogTitle>
            <DialogDescription>
              This will automatically submit {participant?.fullName ?? "this participant"}'s attempt and move them to the separate disqualified list. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={decisionMutation.isPending} onClick={() => setDisqualifyDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" disabled={decisionMutation.isPending || !reviewNote.trim()} onClick={() => decisionMutation.mutate("DISQUALIFY")}>
              {decisionMutation.isPending ? "Submitting…" : "Confirm Disqualify"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
