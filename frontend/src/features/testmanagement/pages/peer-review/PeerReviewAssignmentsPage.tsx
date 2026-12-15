import { latestReviewRounds } from "../../utils/review_display.utils";
import { useLocation } from "react-router-dom";
import { createReviewAssignmentHttpGateway } from "../../api/peer_review_http.api";
import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  LoaderCircle,
  ArrowLeft,
  Plus,
  Search,
  ShieldCheck,
  Users,
  UserRound,
  Ban,
  Pencil,
} from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/shared/components/ui/alert";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { AssessmentReviewList } from "../../components/peer-review/AssessmentReviewList";
import { ReviewConfigurationSummary } from "../../components/peer-review/ReviewConfigurationSummary";
import { AssignmentManagementDialogs } from "../../components/peer-review/AssignmentManagementDialogs";
import { CreateReviewRequestDialog } from "../../components/peer-review/CreateReviewRequestDialog";
import {
  AllocationNotice,
  AssignmentResults,
} from "@/features/testmanagement/components/peer-review/AssignmentResults";
import { usePeerReviewAssignments } from "@/features/testmanagement/hooks/usePeerReviewAssignments";
import type {
  ReviewAssignmentPreviewGateway,
  ReviewAllocationPreview,
  ReviewRequestType,
} from "@/features/testmanagement/types/peer_review";

export function PeerReviewAssignmentsContent({
  gateway, live = false, initialSelection,
}: {
  gateway?: ReviewAssignmentPreviewGateway;
  live?: boolean;
  initialSelection?: { assessmentId?: string; candidateGroupId?: string; type?: ReviewRequestType; round?: number };
}) {
  const { options, allocation, results, management, configurationSource } =
    usePeerReviewAssignments(gateway, live);
  const [sessionSelection, setSessionSelection] = useState(initialSelection?.candidateGroupId);
  const [roundSelection, setRoundSelection] = useState<number | undefined>(initialSelection?.round);
  const [detailOpen, setDetailOpen] = useState(!!initialSelection?.assessmentId);
  const [assignmentSearch, setAssignmentSearch] = useState("");
  const [search, setSearch] = useState("");
  const [assessmentSelection, setAssessmentSelection] = useState<string | undefined>(initialSelection?.assessmentId);
  const [reviewType, setReviewType] = useState<ReviewRequestType>(initialSelection?.type ?? "PEER");
  const createTrigger = useRef<HTMLButtonElement>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<{
    row: ReviewAllocationPreview;
    action: "UPDATE" | "CANCEL";
  }>();
  const [managementNotice, setManagementNotice] = useState<string>();
  const data = options.data;
  const assessmentId = assessmentSelection ?? data?.assessments[0]?.id ?? "";
  const assessment = data?.assessments.find((item) => item.id === assessmentId);
  const savedResult = results[assessmentId];
  const result = savedResult?.type === reviewType ? savedResult : undefined;
  const allAssignments = (data?.assignments[assessmentId] ?? result?.assignments ?? []).filter(row => !sessionSelection || row.candidateGroupId === sessionSelection);
  const roundNumbers = [...new Set(allAssignments.filter(row => row.type === reviewType).map(row => row.roundNumber ?? 1))].sort((a, b) => b - a);
  const latestRound = roundNumbers[0] ?? 1;
  const selectedRound = roundSelection != null && roundNumbers.includes(roundSelection) ? roundSelection : latestRound;
  const assignments = allAssignments.filter(row => row.type === reviewType && (row.roundNumber ?? 1) === selectedRound);
  const selectedSession = assignments[0]?.candidateGroupId;
  const sessionLatest = Math.max(1, ...allAssignments.filter(row => row.type === reviewType && row.candidateGroupId === selectedSession).map(row => row.roundNumber ?? 1));
  const historical = selectedRound !== (selectedSession ? sessionLatest : latestRound);
  const excludedLearners =
    assessment?.learners.filter((item) => !item.hasSubmission) ?? [];

  const enrichedAssignments = assignments;
  return (
    <div className="min-w-0 space-y-6 rounded-xl bg-[#f8f9ff] p-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:p-6">
      {!detailOpen && <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Review management
            </h1>

          </div>
          <p className="max-w-3xl text-sm leading-6 text-slate-500 dark:text-slate-400">
            Manage assessments with review requests. Open an assessment to track self-assessment and peer review assignments.
          </p>
        </div>
        <div className="flex shrink-0 gap-3">{(() => {
          const all = latestReviewRounds(Object.values(data?.assignments ?? {}).flat());
          return <><div className="rounded-xl border bg-background px-5 py-3"><p className="text-xs text-muted-foreground">Total assignments</p><p className="mt-1 text-2xl font-bold">{all.length}</p></div></>;
        })()}</div>
      </div>}
      {!detailOpen && !live && <p className="text-xs text-muted-foreground">Demo data · Not connected to live APIs · Reloading restores the sample.</p>}
      {options.isLoading ? (
        <div
          role="status"
          aria-label="Loading assignment configuration"
          className="space-y-5"
        >
          <div className="flex items-center justify-center gap-3 py-4 text-sm font-medium text-blue-800 dark:text-blue-200">
            <LoaderCircle aria-hidden="true" className="size-5 animate-spin motion-reduce:animate-none" />
            <span>Loading review data...</span>
          </div>
          <div aria-hidden="true" className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
            {[0, 1].map(index => <div key={index} className="space-y-5 rounded-xl border border-blue-100 bg-background p-6 dark:border-blue-900">
              <Skeleton className="h-6 w-2/3 bg-blue-100/70 motion-reduce:animate-none dark:bg-blue-900/40" />
              <Skeleton className="h-4 w-1/2 bg-blue-100/70 motion-reduce:animate-none dark:bg-blue-900/40" />
              <Skeleton className="h-48 bg-blue-50 motion-reduce:animate-none dark:bg-blue-950/40" />
              <Skeleton className="h-10 bg-blue-100/70 motion-reduce:animate-none dark:bg-blue-900/40" />
            </div>)}
          </div>
        </div>
      ) : options.isError ? (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Unable to load assignment configuration</AlertTitle>
          <AlertDescription>
            <p>{options.error.message}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => options.refetch()}
              className="mt-3"
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : data && data.assessments.length > 0 ? (
        <div className="min-w-0 space-y-6">
          <div
            className={
              detailOpen
                ? "min-w-0 space-y-6"
                : "min-w-0 space-y-5 rounded-xl border border-slate-200 bg-background p-5 shadow-sm dark:border-border sm:p-7"
            }
          >
            {!detailOpen && <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold">
                    Assessments with review requests
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Manage review requests and monitor student progress.
                  </p>
                </div>
              {!detailOpen && <div className="relative min-w-52 flex-1 sm:max-w-sm"><label className="sr-only" htmlFor="assessment-search">Search assessments</label><Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" /><input id="assessment-search" className="h-10 w-full rounded-lg border-0 bg-[#eff4ff] pl-9 pr-3 text-sm dark:bg-blue-950/30" placeholder="Search by assessment title..." value={search} onChange={event => setSearch(event.target.value)} /></div>}
              {!detailOpen && !live && <Button
                className="shrink-0 whitespace-nowrap bg-[#1e40af] text-white hover:bg-blue-900"
                ref={createTrigger}
                disabled={management.isPending}
                onClick={() => {
                  allocation.reset();
                  setCreateOpen(true);
                }}
              >
                <Plus />
                Create review
              </Button>}
            </div>}
            {!detailOpen ? (
              <section aria-label="Assessment list" className="space-y-5">
                <AssessmentReviewList options={data} search={search} onOpen={id => {
                  const rows = data.assignments[id] ?? []; setAssessmentSelection(id); setSessionSelection(undefined); setRoundSelection(undefined); setReviewType(rows.some(row => row.type === "PEER") ? "PEER" : rows.some(row => row.type === "INSTRUCTOR") ? "INSTRUCTOR" : "SELF"); setManagementNotice(undefined); setAssignmentSearch(""); setDetailOpen(true);
                }} />
              </section>
            ) : (
              <>
                <section aria-label="Assessment details" className="relative overflow-hidden rounded-lg bg-background p-6 shadow-sm sm:p-8">
                  <div className="pointer-events-none absolute inset-y-0 right-0 w-1/3 bg-gradient-to-l from-[#eff4ff]/70 to-transparent dark:from-blue-950/20" />
                  <div className="relative space-y-4">
                    <div className="pb-[10px]">
                <Button
                  variant="outline"
                  disabled={management.isPending}
                  onClick={() => {
                    setDetailOpen(false);
                    setManagementNotice(undefined);
                  }}
                >
                  <ArrowLeft />
                  <span aria-hidden="true">Back to list</span><span className="sr-only">Assessment list</span>
                </Button>
                    </div>
                    <div className="flex flex-wrap items-center gap-3"><Badge className="rounded bg-[#1e40af] text-xs uppercase tracking-wide text-white">Assessment</Badge><span className="text-xs font-medium tracking-wide text-muted-foreground">Self-assessment, peer review & instructor grading</span></div>
                    <h2 className="max-w-4xl text-2xl font-bold leading-tight text-[#00288e] dark:text-blue-200 sm:text-3xl">{assessment?.title}</h2>
                    <p className="max-w-4xl text-sm leading-6 text-muted-foreground">{reviewType === "PEER" ? "Eligible submissions are allocated automatically in a round-robin cycle. Each student reviews a peer's work using the configured rubric." : reviewType === "INSTRUCTOR" ? "All eligible student submissions are assigned directly to the responsible instructor for rubric-based grading." : "Students review their own submissions using the configured rubric. Results are recorded separately for each answer."}</p>
                    <div className="pt-5">
                      <div className="inline-flex max-w-full flex-wrap gap-2 rounded-lg bg-[#eff4ff] p-2 dark:bg-blue-950/30" role="group" aria-label="Select review type">
                        {(["PEER", "SELF", "INSTRUCTOR"] as const).map(type => <Button key={type} className={reviewType === type ? "gap-2 bg-white px-4 text-[#00288e] shadow-sm hover:bg-white dark:bg-slate-900 dark:text-blue-200" : "gap-2 px-4 text-muted-foreground"} variant="ghost" aria-pressed={reviewType === type} disabled={management.isPending} onClick={() => { setReviewType(type); setRoundSelection(undefined); setAssignmentSearch(""); setManagementNotice(undefined); }}>{type === "PEER" ? <Users className="size-4" /> : type === "INSTRUCTOR" ? <ShieldCheck className="size-4" /> : <UserRound className="size-4" />}{type} — {type === "PEER" ? "Peer review" : type === "INSTRUCTOR" ? "Instructor grading" : "Self-assessment"}{reviewType === type && <span aria-hidden="true" className="ml-2 rounded bg-[#1e40af] px-2 py-0.5 text-[10px] text-white">Selected</span>}</Button>)}
                      </div>
                    </div>
                  </div>
                </section>
                {roundNumbers.length > 0 && <div className="flex flex-wrap items-center gap-3">
                  <label htmlFor="review-round" className="text-sm font-medium">Review round</label>
                  <select id="review-round" className="rounded-md border bg-background p-2 text-sm" value={selectedRound} disabled={management.isPending || allocation.isPending} onChange={event => { setRoundSelection(Number(event.target.value)); setManagementNotice(undefined); }}>
                    {roundNumbers.map(number => <option key={number} value={number}>Round {number}{allAssignments.find(row => row.type===reviewType && (row.roundNumber ?? 1)===number)?.sessionName ? ` · ${allAssignments.find(row => row.type===reviewType && (row.roundNumber ?? 1)===number)?.sessionName}` : number === latestRound ? " · Latest" : " · History"}</option>)}
                  </select>
                  {assignments[0]?.sessionName && <span className="text-sm font-medium">Session: {assignments[0].sessionName}</span>}
                  {historical && <span className="text-sm text-muted-foreground">Read-only history</span>}
                </div>}
                {result && !historical && <AllocationNotice result={result} live={live} />}
                {assignments.some(item => item.type === reviewType) ? <>
                  {assignments.filter(item => item.type === reviewType).every(item => item.status === "CANCELLED") && <Alert><AlertTitle>Request {reviewType} cancelled</AlertTitle><AlertDescription>Saved scores, comments and rubrics remain available in history. Create a new round to assign reviews again.</AlertDescription></Alert>}
                  <section aria-label="Review request configuration" className="space-y-6 rounded-lg bg-background p-5 shadow-sm sm:p-6">
                    <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-blue-100/80 bg-[#f8f9ff]/95 p-4 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-[#f8f9ff]/85 dark:border-blue-900/50 dark:bg-blue-950/80">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <span className="rounded-lg bg-[#1e40af] p-3 text-white"><ShieldCheck className="size-5" /></span>
                        <div className="min-w-0 space-y-1"><div className="flex flex-wrap items-center gap-3"><h3 className="text-lg font-semibold">Request {reviewType === "PEER" ? "Peer review (PEER Evaluation)" : reviewType === "INSTRUCTOR" ? "Instructor grading (INSTRUCTOR Evaluation)" : "Self-assessment (SELF Evaluation)"}</h3><Badge className={assignments.filter(item => item.type === reviewType).every(item => item.status === "CANCELLED") ? "bg-red-100 text-red-800" : "bg-blue-100 text-[#00288e]"}>{assignments.filter(item => item.type === reviewType).every(item => item.status === "CANCELLED") ? "Cancelled" : "Active"}</Badge></div><p className="text-xs leading-5 text-muted-foreground">{reviewType === "PEER" ? "Automatic round-robin allocation. Anonymity follows the review request settings." : reviewType === "INSTRUCTOR" ? "Assign all student submissions directly to the responsible instructor for rubric-based grading." : "Assign each submission to its author for rubric-based self-assessment."}</p></div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {!historical && assignments.length > 0 && assignments.every(item => item.status === "CANCELLED") && (live ? <Button asChild variant="outline"><a href={`/assessments/${assessmentId}`}>Open assessment to create a new round</a></Button> : <Button disabled={allocation.isPending || management.isPending} onClick={() => { allocation.reset(); setCreateOpen(true); }}><Plus className="size-4" />Create new round</Button>)}
                        <Button variant="outline" disabled={historical || allocation.isPending || management.isPending || !assignments.some(item => item.type === reviewType && item.status !== "CANCELLED" && item.status !== "SUBMITTED")} onClick={() => {
                          const row = assignments.find(item => item.type === reviewType && item.status !== "CANCELLED" && item.status !== "SUBMITTED");
                          if (row) { management.reset(); setManagementNotice(undefined); setEditing({ row, action: "UPDATE" }); }
                        }}><Pencil className="size-4" />Edit schedule</Button>
                      <Button variant="destructive" className="shrink-0 whitespace-nowrap" disabled={historical || allocation.isPending || management.isPending || assignments.filter(item => item.type === reviewType).every(item => item.status === "CANCELLED")} onClick={() => {
                        const row = assignments.find(item => item.type === reviewType);
                        if (row) { management.reset(); setManagementNotice(undefined); setEditing({ row, action: "CANCEL" }); }
                      }}><Ban className="size-4" />Cancel request {reviewType}</Button>
                      </div>
                    </div>
                    <ReviewConfigurationSummary rows={assignments.filter(item => item.type === reviewType)} />
                  </section>
                <AssignmentResults
                  showCheckReview={live}
                  search={assignmentSearch}
                  onSearchChange={setAssignmentSearch}
                  assignments={enrichedAssignments.filter(
                    (item) => item.type === reviewType && `${item.reviewer.name} ${item.author.name} ${item.reviewer.email} ${item.author.email}`.toLocaleLowerCase().includes(assignmentSearch.trim().toLocaleLowerCase()),
                  )}
                  excludedLearners={excludedLearners}
                />
                </> : <div className="space-y-4 rounded-xl border border-dashed bg-background p-10 text-center"><h3 className="text-lg font-semibold">Review not configured: {reviewType} for this assessment</h3><p className="text-sm text-muted-foreground">Create a request to allocate submissions automatically for the selected type.</p>{live ? <Button asChild variant="outline"><a href={`/assessments/${assessmentId}`}>Open assessment to create review</a></Button> : <Button className="bg-[#1e40af] text-white hover:bg-blue-900" onClick={() => { allocation.reset(); setCreateOpen(true); }}>Create review {reviewType}</Button>}</div>}
                {managementNotice && (
                  <p
                    role="status"
                    className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-100"
                  >
                    {managementNotice}
                  </p>
                )}

              </>
            )}
          </div>
        </div>
      ) : (
        <Alert>
          <AlertTitle>No review requests yet</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>{live ? "Open an assessment with submitted work and select Create review. Its assignments will appear here." : "Create a review request for an assessment with submitted work. Its review assignments will appear here."}</p>
            {live && <Button asChild className="bg-[#1e40af] text-white hover:bg-blue-900"><a href="/assessments">View assessments</a></Button>}
            {!live && configurationSource && <Button ref={createTrigger} className="bg-[#1e40af] text-white hover:bg-blue-900" onClick={() => { allocation.reset(); setCreateOpen(true); }}><Plus className="mr-2 size-4" />Create review</Button>}
          </AlertDescription>
        </Alert>
      )}
      {createOpen && data && (
        <CreateReviewRequestDialog
          options={data}
          configurationSource={configurationSource}
          initialAssessmentId={assessmentId}
          initialType={reviewType}
          pending={allocation.isPending}
          error={allocation.error?.message}
          onClearError={() => allocation.reset()}
          onClose={() => setCreateOpen(false)}
          onAfterClose={() => createTrigger.current?.focus()}
          onSubmit={async (input) => {
            await allocation.mutateAsync(input);
            setAssessmentSelection(input.assessmentId);
            setReviewType(input.type ?? "PEER");
            setRoundSelection(undefined);
            setManagementNotice(undefined);
            setCreateOpen(false);
            setDetailOpen(true);
          }}
        />
      )}
      {editing && (
        <AssignmentManagementDialogs
          key={`${editing.row.assignmentId}-${editing.action}`}
          row={editing.row}
          live={live}
          initialOpening={(() => {
            const editable = assignments.filter(row => row.type === editing.row.type && row.status !== "CANCELLED" && row.status !== "SUBMITTED");
            return editable.every(row => row.opensAt === editable[0]?.opensAt) ? editable[0]?.opensAt ?? null : null;
          })()}
          initialDeadline={(() => {
            const editable = assignments.filter(row => row.type === editing.row.type && row.status !== "CANCELLED" && row.status !== "SUBMITTED");
            return editable.every(row => row.dueAt === editable[0]?.dueAt) ? editable[0]?.dueAt ?? null : null;
          })()}
          assessmentTitle={assessment?.title ?? ""}
          affectedCount={assignments.filter(row => row.type === editing.row.type).length}
          completedCount={assignments.filter(row => row.type === editing.row.type && row.reviewedAnswers === row.answerCount).length}
          action={editing.action}
          pending={management.isPending}
          refreshing={options.isFetching}
          onRefresh={() => {
            void options.refetch().then((refreshed) => {
              const row = refreshed.data?.assignments[
                editing.row.assessmentId
              ]?.find((item) => item.assignmentId === editing.row.assignmentId);
              if (row) {
                setEditing((current) =>
                  current ? { ...current, row } : current,
                );
                management.reset();
              }
            });
          }}
          error={management.error?.message}
          onClose={() => setEditing(undefined)}
          onConfirm={(dueAt, opensAt) => {
            const command =
              editing.action === "UPDATE"
                ? {
                    action: "UPDATE" as const,
                    request: {
                      assessmentId: editing.row.assessmentId,
                      type: editing.row.type,
                      expectedVersion: editing.row.configurationVersion,
                      candidateGroupId: editing.row.candidateGroupId,
                      dueAt,
                      opensAt,
                    },
                  }
                : {
                    action: "CANCEL" as const,
                    assessmentId: editing.row.assessmentId,
                    type: editing.row.type,
                    expectedVersion: editing.row.configurationVersion,
                      candidateGroupId: editing.row.candidateGroupId,
                  };
            management.mutate(command, {
              onSuccess: () => {
                setManagementNotice(
                  editing.action === "UPDATE"
                    ? live ? "Review schedule updated for incomplete assignments." : "Review schedule updated for incomplete assignments (demo)."
                    : live ? "Review request cancelled. Scores, comments, snapshots and history are retained." : "Review request cancelled (demo). Scores, comments, snapshots and history are retained.",
                );
                setEditing(undefined);
              },
            });
          }}
        />
      )}
    </div>
  );
}
export default function PeerReviewAssignmentsPage() {
  const { pathname, search } = useLocation();
  const params = new URLSearchParams(search);
  const round = Number(params.get("round"));
  const initialSelection = {
    assessmentId: params.get("assessmentId") || undefined,
    candidateGroupId: params.get("candidateGroupId") || undefined,
    type: params.get("type") === "SELF" ? "SELF" as const : params.get("type") === "INSTRUCTOR" ? "INSTRUCTOR" as const : "PEER" as const,
    round: Number.isInteger(round) && round > 0 ? round : undefined,
  };
  const live = !pathname.startsWith("/preview/");
  const gateway = useMemo(() => live ? createReviewAssignmentHttpGateway() : undefined, [live]);
  return (
    <MainLayout
      pathName={{
        "peer-reviews": "Peer review",
        assignments: "Peer review allocation",
        preview: "Preview",
        "peer-review-assignments": "Peer review allocation",
      }}
    >
      <PeerReviewAssignmentsContent key={`${live ? "api" : "preview"}:${search}`} gateway={gateway} live={live} initialSelection={initialSelection} />
    </MainLayout>
  );
}
