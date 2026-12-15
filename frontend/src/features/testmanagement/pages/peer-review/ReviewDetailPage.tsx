import { rubricWeightedAverage } from "../../utils/review_scoring.utils";
import { reviewDisplayLabel } from "../../utils/review_display.utils";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { createLearnerReviewHttpGateway } from "../../api/learner_review_http.api";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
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
  onApprovalReasonChange?: (value: string) => void;
  backLabel?: string;
  gateway?: ReviewScoringPreviewGateway;
  onBack: () => void;
}
export function ReviewDetailContent({ assignmentId, gateway, onBack, live = false, submissionAvailable = true, showUnavailableApproval = false, approvalReason, onApprovalReasonChange, backLabel = "Back to assigned reviews" }: Props) {
  const state = useReviewScoring(assignmentId, gateway, approvalReason);
  const { query, form, currentAnswer, progress, mutation } = state;
  const assignment = form?.assignment;
  const facultyReview = !!form?.moderation;
  const workspace = useRef<HTMLDivElement>(null);
  const questionNavigation = useRef<HTMLElement>(null);
  const questionStrip = useRef<HTMLDivElement>(null);
  const selectedQuestion = useRef<HTMLButtonElement>(null);
  const [questionScroll, setQuestionScroll] = useState({ left: false, right: false });
  const rubricScroll = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const strip = questionStrip.current;
    if (!strip) return;
    const update = () => {
      const left = strip.scrollLeft > 1;
      const right = strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 1;
      setQuestionScroll(previous => previous.left === left && previous.right === right ? previous : { left, right });
    };
    update();
    strip.addEventListener("scroll", update, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(update);
    observer?.observe(strip);
    return () => { strip.removeEventListener("scroll", update); observer?.disconnect(); };
  }, [assignment?.answers]);
  useLayoutEffect(() => {
    const strip = questionStrip.current;
    const selected = selectedQuestion.current;
    if (!strip || !selected) return;
    const viewport = strip.getBoundingClientRect();
    const card = selected.getBoundingClientRect();
    const left = card.left < viewport.left ? card.left - viewport.left : card.right > viewport.right ? card.right - viewport.right : 0;
    if (left) strip.scrollBy?.({ left, behavior: "auto" });
  }, [currentAnswer?.id]);
  const scrollQuestions = (direction: number) => {
    const strip = questionStrip.current;
    strip?.scrollBy({ left: direction * strip.clientWidth * 0.8, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  useLayoutEffect(() => { if (rubricScroll.current) rubricScroll.current.scrollTop = 0; }, [currentAnswer?.id]);
  useLayoutEffect(() => {
    const navigation = questionNavigation.current;
    if (!navigation || !workspace.current) return;
    const scrollport = workspace.current.closest("main");
    const measure = () => {
      if (scrollport && workspace.current?.closest(".review-app-shell")) {
        // Sticky uses the padded scrollport edge; align the bar with the header boundary.
        const padding = Number.parseFloat(window.getComputedStyle(scrollport).paddingTop) || 0;
        workspace.current.style.setProperty("--review-nav-top", `${-padding}px`);
      }
      workspace.current?.style.setProperty("--review-nav-height", `${navigation.getBoundingClientRect().height}px`);
      workspace.current?.style.setProperty("--review-viewport-height", `${scrollport?.clientHeight || window.innerHeight}px`);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(navigation);
    if (scrollport) observer.observe(scrollport);
    return () => observer.disconnect();
  }, [form]);
  const completedCriteria = progress.reduce(
    (sum, item) => sum + item.completed,
    0,
  );
  const totalCriteria = progress.reduce(
    (sum, item) => sum + item.totalCriteria,
    0,
  );
  const weightedAverage = form?.approval?.status === "APPROVED" && form.approvedScore
    ? form.approvedScore.reviewScore ?? undefined
    : assignment ? rubricWeightedAverage(assignment, state.effectiveDraft, form?.results ?? []) : undefined;
  const completedAnswers = progress.filter((item) => item.complete).length;
  const activeIndex =
    assignment?.answers.findIndex(
      (answer) => answer.id === currentAnswer?.id,
    ) ?? 0;
  const aiPanel = state.aiAvailable && !state.readOnly && <ReviewAiProposalPanel
                  questionNumber={activeIndex + 1}
                  compact={facultyReview}
                  hasAcceptedAnswers={Object.keys(state.acceptedCriteria).length > 0}
                  available={state.aiAvailable}
                  pending={state.ai.isPending}
                  disabled={mutation.isPending || !!currentAnswer?.rubric.criteria.every(criterion => state.acceptedCriteria[currentAnswer.id]?.includes(criterion.id))}
                  hasDraft={!!currentAnswer && (Object.values(state.draft[currentAnswer.id] ?? {}).some(value => value.score !== "" || value.comment !== "") || !!form?.results.some(result => result.answerId === currentAnswer.id))}
                  hasProposal={state.hasAiProposal}
                  edited={state.aiEdited}
                  error={state.ai.isError ? state.ai.error.message : undefined}
                  onGenerate={() => state.ai.mutate(currentAnswer?.id)}
                />;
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
        {assignment && !facultyReview && (
          <>
            <Badge className="bg-[#eff4ff] text-[#00288e] dark:bg-blue-950 dark:text-blue-200">{state.cancelled ? "Request cancelled" : state.submitted ? "View submitted review" : "Reviewing"}</Badge>
          </>
        )}
      </div>
  );
  return (
    <div ref={workspace} className={`${facultyReview ? "review-faculty-workspace " : ""}review-stitch-page review-stitch-page-detail mx-auto w-full max-w-[1440px] min-w-0 space-y-6 rounded-xl max-sm:pb-24 bg-[#f8f9ff] p-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:p-6`}>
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
                  <div className="flex flex-wrap gap-2"><Badge className="bg-indigo-600 text-white">{assignment.type === "INSTRUCTOR" ? "INSTRUCTOR · DIRECT GRADING" : assignment.type === "SELF" ? "SELF · SELF-ASSESSMENT" : "PEER · PEER REVIEW"}</Badge>{facultyReview && <Badge className={state.cancelled ? "bg-red-50 text-red-800" : form.approval?.status === "APPROVED" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}>{state.cancelled ? "Cancelled" : form.approval?.status === "APPROVED" ? "Approved" : "Pending approval"}</Badge>}<Badge className="gap-1 bg-[#e5eeff] text-slate-700 dark:bg-blue-950 dark:text-blue-200"><LockKeyhole className="size-3" />Author: {reviewDisplayLabel(assignment.authorDisplayName, "Assigned author")}{assignment.anonymous && !/anonymous/i.test(assignment.authorDisplayName ?? "") && " (Anonymous)"}</Badge></div>
                  <h1 className="text-2xl font-semibold leading-tight text-[#00288e] dark:text-blue-200 sm:text-3xl">{assignment.assessmentTitle}</h1>
                  <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><Clock3 className="size-3.5 text-red-600" />{assignment.dueAt ? `Review deadline: ${formatReviewDeadline(assignment.dueAt)}` : "No deadline"}</span><span className="flex items-center gap-1.5"><ShieldCheck className="size-3.5 text-[#00288e] dark:text-blue-200" />Immutable rubric snapshot for each question</span></div>
                  {assignment.anonymous && <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="size-3.5 text-[#00288e] dark:text-blue-200" />Double-blind peer review</p>}
                </div>
                <div className="min-w-0 space-y-3">
                  <div className="w-full">
                  {state.aiAvailable && !state.readOnly && <ReviewAiProposalPanel buttonOnly available pending={state.ai.isPending && state.ai.variables === undefined} disabled={mutation.isPending || state.allAccepted || state.ai.isPending} hasDraft={state.hasDraft} hasProposal={state.hasAiProposal} edited={state.aiEdited} hasAcceptedAnswers={Object.keys(state.acceptedCriteria).length > 0} onGenerate={() => state.ai.mutate(undefined)} />}
                  </div>
                <div className="space-y-3 rounded-lg border border-blue-100 bg-[#eff4ff] p-4 dark:border-blue-900 dark:bg-blue-950/30">
                  <div className="flex flex-wrap justify-between gap-2 text-xs"><span>{facultyReview ? "Instructor review progress" : "Submission progress"}</span><strong className="text-[#00288e] dark:text-blue-200">{completedAnswers}/{assignment.answers.length} {facultyReview ? "questions ready" : "questions completed"}</strong></div>
                  <Progress aria-label="Submission criteria progress" className="h-1.5" value={totalCriteria ? completedCriteria / totalCriteria * 100 : 0} />
                  <p className="text-right text-xs text-muted-foreground">Scored <strong>{completedCriteria}/{totalCriteria}</strong> required criteria</p>
                  <div aria-label="Overall rubric score" className="flex items-center justify-between gap-3 border-t border-blue-200 pt-3 dark:border-blue-800">
                    <div><p className="text-xs font-semibold">Weighted overall score</p><p className="mt-1 text-[10px] text-muted-foreground">{form.approval?.status === "APPROVED" ? "Instructor-approved result" : "Based on rubric point allocation"}</p></div>
                    <p className="shrink-0 font-mono text-2xl font-bold tabular-nums text-[#00288e] dark:text-blue-200">{weightedAverage === undefined ? "—" : formatReviewScore(weightedAverage)}<span className="ml-1 text-xs font-normal text-foreground">/ 10.0</span></p>
                  </div>
                  {!facultyReview && submissionAvailable && !state.submitted && !state.cancelled && <Button onClick={state.openConfirmation} disabled={!state.canSend || state.ai.isPending} className="h-11 w-full bg-[#00288e] text-white hover:bg-blue-900 max-sm:fixed max-sm:bottom-4 max-sm:left-4 max-sm:right-4 max-sm:z-20 max-sm:w-[calc(100%-2rem)]"><Send />{form.moderation ? "Approve all" : "Submit all reviews"}</Button>}
                  {!submissionAvailable && showUnavailableApproval && <Button disabled className="h-11 w-full bg-emerald-700 text-white"><ShieldCheck />Approve</Button>}
                </div>
                </div>
              </CardContent>
            </Card>
            {!submissionAvailable && <Alert><Info /><AlertTitle>Submitted work · Gemini grading</AlertTitle><AlertDescription>Submission content from Assessment. AI scores and comments are editable drafts until saved.</AlertDescription></Alert>}
            {form.approval?.status === "APPROVED" && form.approvedScore?.assessmentContribution != null && <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-blue-950">
              <p className="font-semibold">Approved assessment contribution</p>
              <p className="mt-1 font-mono text-xl font-bold">{form.approvedScore.assessmentContribution.toFixed(2)} / {form.approvedScore.assessmentMaximum?.toFixed(2)} points</p>
              <p className="mt-1 text-xs">Contribution on the assessment's 10-point scale. Other sections are graded separately.</p>
            </div>}
            {form.approval && !facultyReview && assignment.type !== "INSTRUCTOR" && <Alert><ShieldCheck /><AlertTitle>Instructor approval: {form.approval.status}</AlertTitle><AlertDescription>
              <p>{form.approval.status === "PENDING" ? "Submitted scores cannot be used or released until the responsible instructor approves them." : form.approval.reason}</p>
              {form.approval.status === "APPROVED" && (() => {
                const hasQuestionWeights = assignment.answers.some(item => item.scoringWeight != null);
                const totalQuestionShare = assignment.answers.reduce((sum, item) => {
                  const rubricMax = item.rubric.criteria.reduce((acc, c) => acc + c.maxScore, 0) || 10;
                  return sum + (hasQuestionWeights && item.scoringWeight ? item.scoringWeight.points * item.scoringWeight.multiplier : rubricMax);
                }, 0);
                return <>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-[#eff4ff] px-4 py-3 text-slate-900 dark:border-blue-800 dark:bg-blue-950/40 dark:text-slate-100">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#00288e] dark:text-blue-200">Approved weighted overall score</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{hasQuestionWeights ? "Weighted by assessment question points & multiplier" : `Equal question weight (${assignment.answers.length ? Math.round(1000 / assignment.answers.length) / 10 : 100}% per question) · Rubric criterion weights`}</p>
                    </div>
                    <strong className="font-mono text-xl font-bold tabular-nums text-[#00288e] dark:text-blue-200">{weightedAverage === undefined ? "—" : formatReviewScore(weightedAverage)} / 10.0</strong>
                  </div>
                  {form.approval.effectiveResults.map((answer, index) => {
                    const questionIndex = assignment.answers.findIndex(item => item.id === answer.answerId);
                    const question = assignment.answers[questionIndex];
                    const questionMax = question ? question.rubric.criteria.reduce((sum, c) => sum + c.maxScore, 0) || 10 : 10;
                    const questionShare = question ? (hasQuestionWeights && question.scoringWeight ? question.scoringWeight.points * question.scoringWeight.multiplier : questionMax) : questionMax;
                    const questionWeightPercent = totalQuestionShare > 0 ? Math.round((questionShare / totalQuestionShare) * 1000) / 10 : 0;
                    const weightedContribution = totalQuestionShare > 0 ? (answer.totalScore / questionMax) * (questionShare / totalQuestionShare) * 10 : answer.totalScore;
                    return <section key={answer.answerId} className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-background p-4 text-slate-900 dark:border-slate-700 dark:text-slate-100">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-bold">Question {questionIndex >= 0 ? questionIndex + 1 : index + 1}: {formatReviewScore(answer.totalScore)} / 10</h3>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {question?.scoringWeight && (
                            <span className="rounded bg-indigo-50 px-2 py-0.5 font-medium text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                              {question.scoringWeight.points} pts × {question.scoringWeight.multiplier}
                            </span>
                          )}
                          <span className="rounded bg-[#eff4ff] px-2.5 py-0.5 font-semibold text-[#00288e] dark:bg-blue-950 dark:text-blue-200">
                            Weight: {questionWeightPercent}% · Weighted: {formatReviewScore(weightedContribution)} / {formatReviewScore(questionWeightPercent / 10)}
                          </span>
                        </div>
                      </div>
                      {question && <p className="whitespace-pre-wrap text-sm leading-6">{question.questionContent}</p>}
                      {answer.criteria.map((item, criterionIndex) => {
                        const criterion = question?.rubric.criteria.find(criterion => criterion.id === item.criterionId);
                        const criterionWeightPercent = criterion && questionMax > 0 ? Math.round((criterion.maxScore / questionMax) * 1000) / 10 : undefined;
                        return <div key={item.criterionId} className="space-y-1 border-t border-slate-100 pt-3 dark:border-slate-800">
                          <p className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="flex flex-wrap items-center gap-2">
                              <strong>{criterion?.name ?? `Criterion ${criterionIndex + 1}`}</strong>
                              {criterionWeightPercent !== undefined && (
                                <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-medium text-[#00288e] dark:bg-blue-950 dark:text-blue-200">
                                  Weight: {criterionWeightPercent}%
                                </span>
                              )}
                            </span>
                            <strong className="font-bold tabular-nums text-black dark:text-white">{formatReviewScore(item.score)}{criterion ? ` / ${formatReviewScore(criterion.maxScore)}` : ""}</strong>
                          </p>
                          <p className="whitespace-pre-wrap text-sm leading-6">{item.comment || "No comment"}</p>
                        </div>;
                      })}
                    </section>;
                  })}
                </>;
              })()}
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
              ref={questionNavigation}
              aria-label="Answers to review"
              className="review-sticky-questions sticky top-0 z-30 rounded-xl border border-slate-200 bg-[#f8f9ff] p-3 shadow-sm dark:border-slate-800 dark:bg-slate-950"
            >
              <h2 className="sr-only">
                Submission answers
              </h2>
              <div className="flex min-w-0 items-center gap-2">
              {(questionScroll.left || questionScroll.right) && <Button variant="outline" size="icon" aria-label="Scroll questions left" disabled={!questionScroll.left} onClick={() => scrollQuestions(-1)} className="shrink-0"><ChevronLeft /></Button>}
              <div ref={questionStrip} className="flex min-w-0 flex-1 gap-3 overflow-x-auto overscroll-x-contain pb-1">
                {progress.map((item, index) => {
                  const selected = currentAnswer?.id === item.answer.id;
                  return <Button ref={selected ? selectedQuestion : undefined} key={item.answer.id} variant="outline" aria-label={`Question ${index + 1} · ${item.answer.type === "ESSAY" ? "Essay" : "Coding"}: ${item.answer.questionContent}`} aria-pressed={selected} onClick={() => state.setActiveId(item.answer.id)} className={`h-auto min-h-[96px] min-w-[220px] flex-1 items-start justify-between gap-4 whitespace-normal rounded-lg p-4 text-left border border-slate-200 shadow-none dark:border-slate-800 ${selected ? "bg-[#00288e] text-white shadow-md hover:bg-blue-900 hover:text-white" : "bg-background text-slate-900 hover:bg-blue-50 dark:text-slate-100 dark:hover:bg-blue-950"}`}>
                    <span className="min-w-0 space-y-2"><span className="block text-sm font-semibold uppercase tracking-wide">Question {index + 1} · {item.answer.type === "ESSAY" ? "Essay" : "Coding"}</span><span className={`block text-sm font-normal ${selected ? "text-blue-100" : "text-muted-foreground"}`}>Criteria: {item.completed}/{item.totalCriteria} · <strong>{formatReviewScore(item.totalScore)} / 10.0</strong></span></span>
                    {facultyReview && <span className={`shrink-0 rounded px-2.5 py-1.5 text-xs font-semibold uppercase ${selected ? "bg-white/15 text-white" : item.complete ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{item.answer.rubric.criteria.every(criterion => state.acceptedCriteria[item.answer.id]?.includes(criterion.id)) ? "Approved" : selected ? "In review" : item.complete ? "Ready" : "Pending"}</span>}
                    {!facultyReview && (item.complete ? <CheckCircle2 className={`mt-1 size-5 shrink-0 ${selected ? "text-emerald-200" : "text-emerald-700 dark:text-emerald-300"}`} /> : <PencilLine className={`mt-1 size-5 shrink-0 ${selected ? "text-blue-200" : "text-[#00288e] dark:text-blue-200"}`} />)}
                  </Button>;
                })}
              </div>
              {(questionScroll.left || questionScroll.right) && <Button variant="outline" size="icon" aria-label="Scroll questions right" disabled={!questionScroll.right} onClick={() => scrollQuestions(1)} className="shrink-0"><ChevronRight /></Button>}
              </div>
            </section>
            {currentAnswer && (
              <div className={`grid min-w-0 items-start gap-6 ${form.moderation ? "xl:grid-cols-[minmax(0,7fr)_minmax(360px,5fr)]" : "xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"}`}>
                <div className="review-sticky-answer min-w-0 xl:sticky">
                  <ReviewAnswerViewer
                    key={`viewer-${currentAnswer.id}`}
                    answer={currentAnswer}
                    questionNumber={activeIndex + 1}
                  />
                </div>
                <div ref={rubricScroll} className={facultyReview ? "review-sticky-rubric min-w-0 space-y-4 xl:sticky xl:overflow-y-auto xl:overscroll-contain" : "review-sticky-rubric min-w-0 space-y-5 xl:sticky xl:overflow-y-auto xl:overscroll-contain"}>
                {!facultyReview && aiPanel}
                <ReviewCriteriaForm
                  acceptedCriteria={state.acceptedCriteria[currentAnswer.id]}
                  onAcceptStudentReview={criterionId => state.acceptStudentCriterion(currentAnswer.id, criterionId)}
                  headerActions={facultyReview ? aiPanel : undefined}
                  key={currentAnswer.id}
                  answer={currentAnswer}
                  questionNumber={activeIndex + 1}
                  draft={state.draft}
                  effectiveDraft={state.effectiveDraft}
                  results={form.results}
                  studentResults={form.studentResults}
                  readOnly={state.readOnly}
                  editableResults={form.editableResults}
                  compareStudentReview={form.moderation}
                  pending={mutation.isPending || state.ai.isPending}
                  onChange={state.change}
                />
                {activeIndex === assignment.answers.length - 1 && <section aria-label="Question scores" className="space-y-4 rounded-xl border border-slate-200 bg-background p-6 dark:border-slate-800">
                  <h3 className="text-lg font-semibold">Review summary</h3>
                  {progress.map((item, index) => <div key={item.answer.id} className="flex items-start justify-between gap-4 border-t pt-4">
                    <div><h4 className="text-sm font-semibold">Question {index + 1}</h4><p className="mt-2 text-xs text-muted-foreground">{item.completed}/{item.totalCriteria} criteria completed</p></div>
                    <div className="text-right"><p className="text-[10px] uppercase leading-4 tracking-wide">Question score</p><p className="mt-2 whitespace-nowrap font-mono text-2xl font-bold tabular-nums text-[#00288e] dark:text-blue-200">{formatReviewScore(item.totalScore)}<span className="ml-1 text-xs font-normal text-foreground">/ {formatReviewScore(item.answer.rubric.criteria.reduce((sum, criterion) => sum + Math.round(criterion.maxScore * 100), 0) / 100)}</span></p></div>
                  </div>)}
                  <div aria-label="Rubric weighted average" className="flex items-start justify-between gap-4 border-t pt-4">
                    <div><h4 className="text-sm font-semibold">Weighted average</h4><p className="mt-2 text-xs text-muted-foreground">{form.approval?.status === "APPROVED" ? "Instructor-approved result" : assignment.answers.some(answer => answer.scoringWeight) ? "Based on assessment question points and bank weights" : "Based on rubric criterion maximum scores"}{weightedAverage === undefined ? " · Complete all scores and comments" : ""}</p></div>
                    <div className="text-right"><p className="text-[10px] uppercase leading-4 tracking-wide">Review score</p><p className="mt-2 whitespace-nowrap font-mono text-2xl font-bold tabular-nums text-[#00288e] dark:text-blue-200">{weightedAverage === undefined ? "—" : formatReviewScore(weightedAverage)}<span className="ml-1 text-xs font-normal text-foreground">/ 10.0</span></p></div>
                  </div>
                </section>}
                {(mutation.isError || activeIndex < assignment.answers.length - 1 || ((activeIndex === assignment.answers.length - 1) && submissionAvailable && !state.submitted && !state.cancelled)) && (
                  <div className="sticky bottom-0 z-10 rounded-xl border border-slate-200/80 bg-background/95 p-3 shadow-[0_-4px_12px_rgba(15,23,42,0.06)] backdrop-blur supports-[backdrop-filter]:bg-background/85 dark:border-slate-800">
                    {mutation.isError && <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{mutation.error.message}</p>}
                    {activeIndex < assignment.answers.length - 1 && <Button className="h-11 w-full bg-[#1e40af] text-white hover:bg-blue-900" onClick={() => state.setActiveId(assignment.answers[activeIndex + 1].id)}>Next question · {activeIndex + 2}</Button>}
                    {(activeIndex === assignment.answers.length - 1) && submissionAvailable && !state.submitted && !state.cancelled && <Button aria-label={form.moderation ? "Approve all" : "Submit all reviews from last question"} className="h-11 w-full bg-[#1e40af] text-white hover:bg-blue-900" disabled={!state.canSend || state.ai.isPending} onClick={state.openConfirmation}><Send />{form.moderation ? "Approve all" : "Submit all reviews"}</Button>}
                  </div>
                )}
                </div>
              </div>
            )}
            {submissionAvailable && !state.submitted && !state.readOnly && !form.moderation && assignment.type !== "INSTRUCTOR" && <Alert className="border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100"><ShieldCheck /><AlertTitle>Instructor approval required</AlertTitle><AlertDescription>Your self or peer review must be checked by the responsible instructor before its scores can be used or released.</AlertDescription></Alert>}
            {!state.submitted && !state.readOnly && completedAnswers < assignment.answers.length && (
              <p className="flex items-start gap-2 rounded-lg bg-blue-50 p-4 text-xs leading-6 text-blue-950 dark:bg-blue-950/40 dark:text-blue-100">
                <Info className="mt-1 size-4 shrink-0" />
                {assignment.answers.length - completedAnswers} questions still need valid scores and comments for all criteria. Zero is valid; the awarded score does not have to equal 10.
              </p>
            )}
            {!!assignment.readonlyAnswers?.length && <section className="space-y-3 rounded-lg bg-background p-6 shadow-sm"><h2 className="font-semibold">Questions without rubric scoring · Read-only</h2>{assignment.readonlyAnswers.map(answer => <article key={answer.id} className="space-y-2 border-t pt-3"><p className="whitespace-pre-wrap text-sm">{answer.questionContent}</p><p className="whitespace-pre-wrap text-sm text-muted-foreground">{answer.answerContent}</p></article>)}</section>}
            <ReviewSubmitDialog
              live={live}
              moderation={form.moderation}
              offerEmail={live && (!!form.moderation || assignment.type === "INSTRUCTOR")}
              approvalReason={approvalReason}
              onApprovalReasonChange={onApprovalReasonChange}
              open={submissionAvailable && state.confirmOpen}
              pending={mutation.isPending || state.ai.isPending}
              canConfirm={state.canSend}
              scores={progress.map((item, index) => ({
                id: item.answer.id,
                questionNumber: index + 1,
                score: item.totalScore,
              }))}
              onOpenChange={state.setConfirmOpen}
              onConfirm={sendEmail => void state.confirm(sendEmail)}
            />
          </>
        )
      )}
      {!facultyReview && <p className="text-[11px] leading-5 text-muted-foreground">{!submissionAvailable ? "Assessment data · Gemini grading · Draft scores and comments are not saved; leaving or reloading discards them." : live ? "Data from grading-service · Results are saved only when all reviews are submitted. Leaving this page discards unsubmitted scores." : "Demo data · Unsubmitted scores persist while switching questions; leaving or reloading discards them."}</p>}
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
