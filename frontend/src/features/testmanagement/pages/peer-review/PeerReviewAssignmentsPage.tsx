import { InstructorAllocationDialog } from "../../components/peer-review/InstructorAllocationDialog";
import { useLocation } from "react-router-dom";
import { createReviewAssignmentHttpGateway } from "../../api/peer_review_http.api";
import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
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
} from "@/features/testmanagement/types/peer_review";

export function PeerReviewAssignmentsContent({
  gateway, live = false,
}: {
  gateway?: ReviewAssignmentPreviewGateway;
  live?: boolean;
}) {
  const { options, allocation, results, management } =
    usePeerReviewAssignments(gateway);
  const [detailOpen, setDetailOpen] = useState(false);
  const [assignmentSearch, setAssignmentSearch] = useState("");
  const [search, setSearch] = useState("");
  const [assessmentSelection, setAssessmentSelection] = useState<string>();
  const [reviewType, setReviewType] = useState<"SELF" | "PEER">("PEER");
  const createTrigger = useRef<HTMLButtonElement>(null);
  const [instructorOpen, setInstructorOpen] = useState(false);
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
  const assignments =
    data?.assignments[assessmentId] ?? result?.assignments ?? [];
  const excludedLearners =
    assessment?.learners.filter((item) => !item.hasSubmission) ?? [];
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
          const all = Object.values(data?.assignments ?? {}).flat();
          const complete = all.filter(row => row.reviewedAnswers === row.answerCount).length;
          return <><div className="rounded-xl border bg-background px-5 py-3"><p className="text-xs text-muted-foreground">Total assignments</p><p className="mt-1 text-2xl font-bold">{all.length}</p></div><div className="rounded-xl border bg-background px-5 py-3"><p className="text-xs text-muted-foreground">Completion rate</p><p className="mt-1 text-2xl font-bold text-blue-800 dark:text-blue-200">{all.length ? Math.round(complete / all.length * 100) : 0}%</p></div></>;
        })()}</div>
      </div>}
      {!detailOpen && <p className="text-xs text-muted-foreground">{live ? "Data from grading-service · Creation, deadline updates and cancellations are saved. Identities are shown as IDs until the User service is integrated." : "Demo data · Not connected to live APIs · Reloading restores the sample."}</p>}
      {options.isLoading ? (
        <div
          role="status"
          aria-label="Loading assignment configuration"
          className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]"
        >
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
          <span className="sr-only">Loading assignment configuration...</span>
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
              {!detailOpen && <Button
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
                  const rows = data.assignments[id]; setAssessmentSelection(id); setReviewType(rows.some(row => row.type === "PEER") ? "PEER" : "SELF"); setManagementNotice(undefined); setAssignmentSearch(""); setDetailOpen(true);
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
                    <div className="flex flex-wrap items-center gap-3"><Badge className="rounded bg-[#1e40af] text-xs uppercase tracking-wide text-white">Assessment</Badge><span className="text-xs font-medium tracking-wide text-muted-foreground">Self-assessment & peer review</span></div>
                    <h2 className="max-w-4xl text-2xl font-bold leading-tight text-[#00288e] dark:text-blue-200 sm:text-3xl">{assessment?.title}</h2>
                    <p className="max-w-4xl text-sm leading-6 text-muted-foreground">{reviewType === "PEER" ? "Eligible submissions are allocated automatically in a round-robin cycle. Each student reviews a peer's work using the configured rubric." : "Students review their own submissions using the configured rubric. Results are recorded separately for each answer."}</p>
                    <div className="pt-5">
                      <div className="inline-flex max-w-full flex-wrap gap-2 rounded-lg bg-[#eff4ff] p-2 dark:bg-blue-950/30" role="group" aria-label="Select review type">
                        {(["PEER", "SELF"] as const).map(type => <Button key={type} className={reviewType === type ? "gap-2 bg-white px-4 text-[#00288e] shadow-sm hover:bg-white dark:bg-slate-900 dark:text-blue-200" : "gap-2 px-4 text-muted-foreground"} variant="ghost" aria-pressed={reviewType === type} disabled={management.isPending} onClick={() => { setReviewType(type); setAssignmentSearch(""); setManagementNotice(undefined); }}>{type === "PEER" ? <Users className="size-4" /> : <UserRound className="size-4" />}{type} — {type === "PEER" ? "Peer review" : "Self-assessment"}{reviewType === type && <span aria-hidden="true" className="ml-2 rounded bg-[#1e40af] px-2 py-0.5 text-[10px] text-white">Selected</span>}</Button>)}
                      </div>
                    </div>
                  </div>
                </section>
                {result && <AllocationNotice result={result} live={live} />}
                {assignments.some(item => item.type === reviewType) ? <>
                  {assignments.filter(item => item.type === reviewType).every(item => item.status === "CANCELLED") && <Alert><AlertTitle>Request {reviewType} cancelled</AlertTitle><AlertDescription>All assignments are closed to new reviews. Saved scores, comments and rubrics remain available in history.</AlertDescription></Alert>}
                  <section aria-label="Review request configuration" className="space-y-6 rounded-lg bg-background p-5 shadow-sm sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-[#f8f9ff] p-4 dark:bg-blue-950/20">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <span className="rounded-lg bg-[#1e40af] p-3 text-white"><ShieldCheck className="size-5" /></span>
                        <div className="min-w-0 space-y-1"><div className="flex flex-wrap items-center gap-3"><h3 className="text-lg font-semibold">Request {reviewType === "PEER" ? "Peer review (PEER Evaluation)" : "Self-assessment (SELF Evaluation)"}</h3><Badge className={assignments.filter(item => item.type === reviewType).every(item => item.status === "CANCELLED") ? "bg-red-100 text-red-800" : "bg-blue-100 text-[#00288e]"}>{assignments.filter(item => item.type === reviewType).every(item => item.status === "CANCELLED") ? "Cancelled" : "Active"}</Badge></div><p className="text-xs leading-5 text-muted-foreground">{reviewType === "PEER" ? "Automatic round-robin allocation. Anonymity follows the review request settings." : "Assign each submission to its author for rubric-based self-assessment."}</p></div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="outline" disabled={allocation.isPending || management.isPending || !assignments.some(item => item.type === reviewType && item.status !== "CANCELLED" && item.status !== "SUBMITTED")} onClick={() => {
                          const row = assignments.find(item => item.type === reviewType && item.status !== "CANCELLED" && item.status !== "SUBMITTED");
                          if (row) { management.reset(); setManagementNotice(undefined); setEditing({ row, action: "UPDATE" }); }
                        }}><Pencil className="size-4" />Edit deadline</Button>
                      <Button variant="destructive" className="shrink-0 whitespace-nowrap" disabled={allocation.isPending || management.isPending || assignments.filter(item => item.type === reviewType).every(item => item.status === "CANCELLED")} onClick={() => {
                        const row = assignments.find(item => item.type === reviewType);
                        if (row) { management.reset(); setManagementNotice(undefined); setEditing({ row, action: "CANCEL" }); }
                      }}><Ban className="size-4" />Cancel request {reviewType}</Button>
                      </div>
                    </div>
                    <ReviewConfigurationSummary rows={assignments.filter(item => item.type === reviewType)} />
                  </section>
                <AssignmentResults
                  search={assignmentSearch}
                  onSearchChange={setAssignmentSearch}
                  assignments={assignments.filter(
                    (item) => item.type === reviewType && `${item.reviewer.name} ${item.author.name} ${item.reviewer.email} ${item.author.email}`.toLocaleLowerCase().includes(assignmentSearch.trim().toLocaleLowerCase()),
                  )}
                  excludedLearners={excludedLearners}
                />
                </> : <div className="space-y-4 rounded-xl border border-dashed bg-background p-10 text-center"><h3 className="text-lg font-semibold">Review not configured: {reviewType} for this assessment</h3><p className="text-sm text-muted-foreground">Create a request to allocate submissions automatically for the selected type.</p><Button className="bg-[#1e40af] text-white hover:bg-blue-900" onClick={() => { allocation.reset(); setCreateOpen(true); }}>Create review {reviewType}</Button></div>}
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
          <AlertTitle>No allocation configuration</AlertTitle>
          <AlertDescription>
            A valid assessment and rubric are required before creating peer review assignments.
          </AlertDescription>
        </Alert>
      )}
      {live && data && <div className="flex flex-wrap items-center gap-3"><Button variant="outline" onClick={() => setInstructorOpen(true)}>Assign instructor grading</Button><a href="/peer-reviews/instructor" className="text-sm underline">Instructor grading and approvals</a></div>}
      {instructorOpen && data && <InstructorAllocationDialog options={data} onClose={() => setInstructorOpen(false)} />}
      {createOpen && data && (
        <CreateReviewRequestDialog
          options={data}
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
          onConfirm={(dueAt) => {
            const command =
              editing.action === "UPDATE"
                ? {
                    action: "UPDATE" as const,
                    request: {
                      assessmentId: editing.row.assessmentId,
                      type: editing.row.type,
                      expectedVersion: editing.row.configurationVersion,
                      dueAt,
                    },
                  }
                : {
                    action: "CANCEL" as const,
                    assessmentId: editing.row.assessmentId,
                    type: editing.row.type,
                    expectedVersion: editing.row.configurationVersion,
                  };
            management.mutate(command, {
              onSuccess: () => {
                setManagementNotice(
                  editing.action === "UPDATE"
                    ? live ? "Shared deadline updated for incomplete assignments." : "Shared deadline updated for incomplete assignments (demo)."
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
  const { pathname } = useLocation();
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
      <PeerReviewAssignmentsContent key={live ? "api" : "preview"} gateway={gateway} live={live} />
    </MainLayout>
  );
}
