import { useMemo } from "react";
import { createLearnerReviewHttpGateway } from "../../api/learner_review_http.api";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Info,
  LockKeyhole,
  Send,
  ShieldCheck,
  PencilLine,
} from "lucide-react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ReviewStitchLayout } from "../../components/peer-review/ReviewStitchLayout";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/shared/components/ui/alert";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Progress } from "@/shared/components/ui/progress";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { ReviewAnswerViewer } from "../../components/peer-review/ReviewAnswerViewer";
import { ReviewAiProposalPanel } from "../../components/peer-review/ReviewAiProposalPanel";
import { ReviewCriteriaForm } from "../../components/peer-review/ReviewCriteriaForm";
import { ReviewSubmitDialog } from "../../components/peer-review/ReviewSubmitDialog";
import { useReviewScoring } from "../../hooks/useReviewScoring";
import { formatAssessmentDate } from "../../utils/assessment.utils";
import { formatReviewDeadline, formatReviewScore } from "../../utils/review_display.utils";
import type { ReviewScoringPreviewGateway } from "../../types/review_scoring";

interface Props {
  assignmentId: string;
  live?: boolean;
  submissionAvailable?: boolean;
  showUnavailableApproval?: boolean;
  approvalReason?: string;
  backLabel?: string;
  gateway?: ReviewScoringPreviewGateway;
  onBack: () => void;
}
export function ReviewDetailContent({ assignmentId, gateway, onBack, live = false, submissionAvailable = true, showUnavailableApproval = false, approvalReason, backLabel = "Back to assigned reviews" }: Props) {
  const state = useReviewScoring(assignmentId, gateway, approvalReason);
  const { query, form, currentAnswer, progress, mutation } = state;
  const assignment = form?.assignment;
  const completedCriteria = progress.reduce(
    (sum, item) => sum + item.completed,
    0,
  );
  const totalCriteria = progress.reduce(
    (sum, item) => sum + item.totalCriteria,
    0,
  );
  const completedAnswers = progress.filter((item) => item.complete).length;
  const activeIndex =
    assignment?.answers.findIndex(
      (answer) => answer.id === currentAnswer?.id,
    ) ?? 0;
  const backNavigation = (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 text-xs">
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3 text-blue-900 dark:text-blue-200"
          onClick={onBack}
          disabled={mutation.isPending || state.ai.isPending}
        >
          <ArrowLeft />
          {backLabel}
        </Button>
        {assignment && (
          <>
            <Badge className="bg-[#eff4ff] text-[#00288e] dark:bg-blue-950 dark:text-blue-200">{state.cancelled ? "Request cancelled" : state.submitted ? "View submitted review" : "Reviewing"}</Badge>
          </>
        )}
      </div>
  );
  return (
    <div className="review-stitch-page review-stitch-page-detail mx-auto w-full max-w-[1440px] min-w-0 space-y-6 rounded-xl max-sm:pb-24 bg-[#f8f9ff] p-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:p-6">
      {(query.isPending || query.isError || !assignment || !form) && backNavigation}
      {query.isPending ? (
        <div
          role="status"
          aria-label="Loading review"
          className="space-y-5"
        >
          <Skeleton className="h-36" />
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-96" />
            <Skeleton className="h-96" />
          </div>
        </div>
      ) : query.isError ? (
        <Alert variant="destructive">
          <AlertTitle>Unable to open review</AlertTitle>
          <AlertDescription>
            <p>{query.error.message}</p>
            <Button
              className="mt-3"
              variant="outline"
              onClick={() => query.refetch()}
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        assignment &&
        form && (
          <>
            <Card className="rounded-xl border border-slate-200/80 bg-background shadow-none dark:border-slate-800">
              <div className="px-6">{backNavigation}</div>
              <CardContent className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
                <div className="min-w-0 space-y-3">
                  <div className="flex flex-wrap gap-2"><Badge className="bg-indigo-600 text-white">{assignment.type === "INSTRUCTOR" ? "INSTRUCTOR · DIRECT GRADING" : assignment.type === "SELF" ? "SELF · SELF-ASSESSMENT" : "PEER · PEER REVIEW"}</Badge><Badge className="gap-1 bg-[#e5eeff] text-slate-700 dark:bg-blue-950 dark:text-blue-200"><LockKeyhole className="size-3" />Author: {assignment.authorDisplayName}{assignment.anonymous && " (Anonymous)"}</Badge><Badge className="bg-[#e5eeff] font-mono text-[#00288e] dark:bg-blue-950 dark:text-blue-200">{assignment.code}</Badge></div>
                  <h1 className="text-2xl font-semibold leading-tight text-[#00288e] dark:text-blue-200 sm:text-3xl">{assignment.assessmentTitle}</h1>
                  <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><Clock3 className="size-3.5 text-red-600" />{assignment.dueAt ? `Review deadline: ${formatReviewDeadline(assignment.dueAt)}` : "No deadline"}</span><span className="flex items-center gap-1.5"><ShieldCheck className="size-3.5 text-[#00288e] dark:text-blue-200" />Immutable rubric snapshot for each question</span></div>
                  {assignment.anonymous && <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="size-3.5 text-[#00288e] dark:text-blue-200" />Double-blind peer review</p>}
                </div>
                <div className="space-y-3 rounded-lg border border-blue-100 bg-[#eff4ff] p-4 dark:border-blue-900 dark:bg-blue-950/30">
                  <div className="flex flex-wrap justify-between gap-2 text-xs"><span>Submission progress</span><strong className="text-[#00288e] dark:text-blue-200">{completedAnswers}/{assignment.answers.length} questions completed</strong></div>
                  <Progress aria-label="Submission criteria progress" className="h-1.5" value={totalCriteria ? completedCriteria / totalCriteria * 100 : 0} />
                  <p className="text-right text-xs text-muted-foreground">Scored <strong>{completedCriteria}/{totalCriteria}</strong> required criteria</p>
                  {submissionAvailable && !state.submitted && !state.cancelled && <Button onClick={state.openConfirmation} disabled={!state.canSend || state.ai.isPending} className="h-11 w-full bg-[#00288e] text-white hover:bg-blue-900 max-sm:fixed max-sm:bottom-4 max-sm:left-4 max-sm:right-4 max-sm:z-20 max-sm:w-[calc(100%-2rem)]"><Send />{form.moderation ? "Approve" : "Submit all reviews"}</Button>}
                  {!submissionAvailable && showUnavailableApproval && <Button disabled className="h-11 w-full bg-emerald-700 text-white"><ShieldCheck />Approve</Button>}
                </div>
              </CardContent>
            </Card>
            {!submissionAvailable && <Alert><Info /><AlertTitle>Bài đã nộp · Chấm bằng Gemini thật</AlertTitle><AlertDescription>Nội dung lấy từ Assessment. Điểm và nhận xét AI có thể chỉnh sửa trên màn hình; chưa lưu thành điểm chính thức.</AlertDescription></Alert>}
            {form.approval && <Alert><ShieldCheck /><AlertTitle>Instructor approval: {form.approval.status}</AlertTitle><AlertDescription>
              {form.approval.status === "PENDING" ? "Submitted scores cannot be used or released until the responsible instructor approves them." : form.approval.reason}
              {form.approval.status === "APPROVED" && form.approval.effectiveResults.map((answer, index) => <div key={answer.answerId} className="mt-2"><strong>Question {index + 1}: {formatReviewScore(answer.totalScore)} / 10</strong>{answer.criteria.map(item => <p key={item.criterionId} className="whitespace-pre-wrap">{item.score}: {item.comment || "No comment"}</p>)}</div>)}
            </AlertDescription></Alert>}

            {state.cancelled && <Alert><LockKeyhole /><AlertTitle>Assignment request cancelled · History only</AlertTitle><AlertDescription>Submitted scores and comments are retained. Further scoring and submission are disabled for this request.</AlertDescription></Alert>}
            {state.submitted && (
              <Alert className="border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
                <CheckCircle2 />
                <AlertTitle>{form.moderation ? "Review approved · Read-only" : live ? "Review submitted · Read-only" : "Demo review submitted · Read-only"}</AlertTitle>
                <AlertDescription>
                  <p>
                    {live ? "All scores and comments have been saved." : "All scores and comments have been locked in this preview session."}
                    {form.submittedAt &&
                      ` Time: ${formatAssessmentDate(form.submittedAt)}.`}
                  </p>
                  <p>
                    {live ? "You can reopen this submission to view the submitted review." : "Reloading restores the sample data; results have not been saved to the backend."}
                  </p>
                </AlertDescription>
              </Alert>
            )}
            {!state.submitted && !state.cancelled && state.readOnly && (
              <Alert variant="destructive">
                <LockKeyhole />
                <AlertTitle>Unable to submit review</AlertTitle>
                <AlertDescription>
                  {state.configurationError ??
                    (state.expired
                      ? "The review deadline has passed. This submission is read-only."
                      : "This review can no longer be submitted.")}
                </AlertDescription>
              </Alert>
            )}
            {mutation.isError && (
              <Alert variant="destructive">
                <Info />
                <AlertTitle>Review submission failed</AlertTitle>
                <AlertDescription>
                  <p>{mutation.error.message}</p>
                  <p>
                    Your scores and comments have been preserved. Check your connection and submit again.
                  </p>
                </AlertDescription>
              </Alert>
            )}
            <section
              aria-label="Answers to review"
              className="space-y-3"
            >
              <h2 className="text-sm font-semibold">
                Submission answers
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {progress.map((item, index) => {
                  const selected = currentAnswer?.id === item.answer.id;
                  return <Button key={item.answer.id} variant="outline" aria-pressed={selected} onClick={() => state.setActiveId(item.answer.id)} className={`h-auto min-w-0 items-start justify-between gap-3 whitespace-normal rounded-lg border-0 p-4 text-left border border-slate-200 shadow-none dark:border-slate-800 ${selected ? "bg-[#00288e] text-white shadow-md hover:bg-blue-900 hover:text-white" : "bg-background text-slate-900 hover:bg-blue-50 dark:text-slate-100 dark:hover:bg-blue-950"}`}>
                    <span className="min-w-0 space-y-2"><span className="block text-[11px] uppercase tracking-wide">Question {index + 1} · {item.answer.type === "ESSAY" ? "Essay" : "Coding"}</span><span className="block truncate text-base font-semibold">{item.answer.questionContent}</span><span className={`block text-xs font-normal ${selected ? "text-blue-100" : "text-muted-foreground"}`}>Criteria: {item.completed}/{item.totalCriteria} · <strong>{formatReviewScore(item.totalScore)} / 10.0</strong></span></span>
                    {item.complete ? <CheckCircle2 className={`mt-1 size-5 shrink-0 ${selected ? "text-emerald-200" : "text-emerald-700 dark:text-emerald-300"}`} /> : <PencilLine className={`mt-1 size-5 shrink-0 ${selected ? "text-blue-200" : "text-[#00288e] dark:text-blue-200"}`} />}
                  </Button>;
                })}
              </div>
            </section>
            {currentAnswer && (
              <div className={`grid min-w-0 items-start gap-6 ${form.moderation ? "xl:grid-cols-[minmax(0,4fr)_minmax(0,6fr)]" : "xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"}`}>
                <ReviewAnswerViewer
                  key={`viewer-${currentAnswer.id}`}
                  answer={currentAnswer}
                  questionNumber={activeIndex + 1}
                />
                <div className="min-w-0 space-y-5 xl:sticky xl:top-20 xl:max-h-[calc(100dvh-6rem)] xl:overflow-y-auto xl:overscroll-contain">
                {state.aiAvailable && !state.readOnly && <ReviewAiProposalPanel
                  available={state.aiAvailable}
                  pending={state.ai.isPending}
                  disabled={mutation.isPending}
                  hasDraft={state.hasDraft}
                  hasProposal={state.hasAiProposal}
                  edited={state.aiEdited}
                  error={state.ai.isError ? state.ai.error.message : undefined}
                  onGenerate={() => state.ai.mutate()}
                />}
                <ReviewCriteriaForm
                  key={currentAnswer.id}
                  answer={currentAnswer}
                  questionNumber={activeIndex + 1}
                  draft={state.draft}
                  results={form.results}
                  studentResults={form.studentResults}
                  readOnly={state.readOnly}
                  editableResults={form.editableResults}
                  compareStudentReview={form.moderation}
                  pending={mutation.isPending || state.ai.isPending}
                  onChange={state.change}
                />
                {activeIndex < assignment.answers.length - 1 && <Button variant="outline" className="w-full" onClick={() => state.setActiveId(assignment.answers[activeIndex + 1].id)}>Next question · {activeIndex + 2}</Button>}
                </div>
              </div>
            )}
            {submissionAvailable && !state.submitted && !state.readOnly && !form.moderation && assignment.type !== "INSTRUCTOR" && <Alert className="border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100"><ShieldCheck /><AlertTitle>Instructor approval required</AlertTitle><AlertDescription>Your self or peer review must be checked by the responsible instructor before its scores can be used or released.</AlertDescription></Alert>}
            {!state.submitted && !state.readOnly && completedAnswers < assignment.answers.length && (
              <p className="flex items-start gap-2 rounded-lg bg-blue-50 p-4 text-xs leading-6 text-blue-950 dark:bg-blue-950/40 dark:text-blue-100">
                <Info className="mt-1 size-4 shrink-0" />
                {assignment.answers.length - completedAnswers} questions still need valid scores for all criteria. Zero is valid; the awarded score does not have to equal 10.
              </p>
            )}
            {!!assignment.readonlyAnswers?.length && <section className="space-y-3 rounded-lg bg-background p-6 shadow-sm"><h2 className="font-semibold">Questions without rubric scoring · Read-only</h2>{assignment.readonlyAnswers.map(answer => <article key={answer.id} className="space-y-2 border-t pt-3"><p className="whitespace-pre-wrap text-sm">{answer.questionContent}</p><p className="whitespace-pre-wrap text-sm text-muted-foreground">{answer.answerContent}</p></article>)}</section>}
            <ReviewSubmitDialog
              live={live}
              moderation={form.moderation}
              open={submissionAvailable && state.confirmOpen}
              pending={mutation.isPending || state.ai.isPending}
              canConfirm={state.canSend}
              scores={progress.map((item, index) => ({
                id: item.answer.id,
                questionNumber: index + 1,
                score: item.totalScore,
              }))}
              onOpenChange={state.setConfirmOpen}
              onConfirm={() => void state.confirm()}
            />
          </>
        )
      )}
      <p className="text-[11px] leading-5 text-muted-foreground">{!submissionAvailable ? "Assessment data · Gemini grading · Draft scores and comments are not saved; leaving or reloading discards them." : live ? "Data from grading-service · Results are saved only when all reviews are submitted. Leaving this page discards unsubmitted scores." : "Demo data · Unsubmitted scores persist while switching questions; leaving or reloading discards them."}</p>
    </div>
  );
}
export default function ReviewDetailPage() {
  const { assignmentId = "" } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const live = !location.pathname.startsWith("/preview/");
  const gateway = useMemo(() => live ? createLearnerReviewHttpGateway() : undefined, [live]);
  const back = location.pathname.startsWith("/preview/")
    ? "/preview/assigned-reviews"
    : "/peer-reviews/my-assignments";
  return (
    <ReviewStitchLayout>
      <ReviewDetailContent
        key={`${live}-${assignmentId}`}
        live={live}
        gateway={gateway}
        assignmentId={assignmentId}
        onBack={() => navigate(back)}
      />
    </ReviewStitchLayout>
  );
}
