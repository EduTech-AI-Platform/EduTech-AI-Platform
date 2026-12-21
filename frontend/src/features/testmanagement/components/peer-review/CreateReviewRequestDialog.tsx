import { useReviewConfiguration } from "../../hooks/useReviewConfiguration";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { AssignmentConfiguration } from "./AssignmentConfiguration";
import { ReviewRubricTable } from "./ReviewRubricTable";
import { ArrowLeft, ArrowRight, Check, Circle, Eye, LoaderCircle } from "lucide-react";
import { fromDateTimeInput } from "../../utils/assessment.utils";
import { validateReviewSchedule } from "../../utils/review_schedule.utils";
import type { ReviewAllocationInput, ReviewAssignmentOptions, ReviewConfigurationSource, ReviewRequestType } from "../../types/peer_review";

interface Props {
  disabledTypes?: ReviewRequestType[];
  disabledTypeReasons?: Partial<Record<ReviewRequestType, string>>;
  lockedAssessment?: boolean;
  sessionName?: string;
  options: ReviewAssignmentOptions;
  configurationSource?: ReviewConfigurationSource;
  initialAssessmentId: string;
  initialType: ReviewRequestType;
  pending: boolean;
  error?: string;
  onClearError: () => void;
  onClose: () => void;
  onAfterClose: () => void;
  onSubmit: (input: ReviewAllocationInput) => Promise<void>;
}
export function CreateReviewRequestDialog(props: Props) {
  const submitting = useRef(false);
  const content = useRef<HTMLDivElement>(null);
  const stepTitle = useRef<HTMLHeadingElement>(null);
  const [anonymous, setAnonymous] = useState(false);
  const [selection, setAssessmentId] = useState(props.initialAssessmentId);
  const configuration = useReviewConfiguration(props.options, props.configurationSource, selection);
  const { options, assessmentId } = configuration;
  const [type, setType] = useState(props.initialType);
  const [opening, setOpening] = useState("");
  const [openingError, setOpeningError] = useState<string>();
  const [deadline, setDeadline] = useState("");
  const [deadlineError, setDeadlineError] = useState<string>();
  const scheduleErrors = validateReviewSchedule(opening, deadline);
  const [reviewedConfiguration, setReviewedConfiguration] = useState<string>();
  const [questionIndex, setQuestionIndex] = useState(0);
  const [viewed, setViewed] = useState<{ signature: string; indices: number[] }>({ signature: "", indices: [] });
  const assessment = options.assessments.find(item => item.id === assessmentId);
  const rubricId = assessment?.rubricId ?? "";
  const versionNumber = assessment?.rubricVersionNumber ?? 0;
  const rubric = options.rubrics.find(item => item.id === rubricId);
  const hasRubric = configuration.ready && !!rubric?.versions.some(version => version.number === versionNumber);
  const questions = assessment?.questionRubrics ?? [];
  const currentQuestion = questions[questionIndex];
  const lastQuestion = questionIndex >= questions.length - 1;
  const canPreview = configuration.ready && (questions.length > 0 || hasRubric);
  const canCreate = hasRubric && questions.every(question => !!question.rubric && !!question.versionNumber && !question.error);
  const configurationSignature = JSON.stringify({ assessmentId, type, anonymous, opening, deadline, rubricId, versionNumber, rubric, questions });
  const reviewingRubric = reviewedConfiguration === configurationSignature;
  const viewedIndices = viewed.signature === configurationSignature ? viewed.indices : [];
  const allViewed = questions.every((_, index) => viewedIndices.includes(index));
  useEffect(() => {
    if (!reviewingRubric || !currentQuestion?.rubric || !currentQuestion.versionNumber || currentQuestion.error) return;
    setViewed(previous => ({ signature: configurationSignature, indices: [...new Set([...(previous.signature === configurationSignature ? previous.indices : []), questionIndex])] }));
  }, [reviewingRubric, configurationSignature, questionIndex, currentQuestion]);
  useEffect(() => {
    if (content.current) content.current.scrollTop = 0;
    stepTitle.current?.focus({ preventScroll: true });
  }, [reviewingRubric, questionIndex]);
  const clear = () => { setOpeningError(undefined); setDeadlineError(undefined); props.onClearError(); };
  const submit = async () => {
    if (props.pending || submitting.current || !canPreview || props.disabledTypes?.includes(type)) return;
    const errors = validateReviewSchedule(opening, deadline);
    setOpeningError(errors.openingError);
    setDeadlineError(errors.deadlineError);
    if (errors.openingError || errors.deadlineError) {
      setReviewedConfiguration(undefined);
      return;
    }
    if (!reviewingRubric) {
      setQuestionIndex(0);
      setReviewedConfiguration(configurationSignature);
      return;
    }
    if (!lastQuestion) {
      setQuestionIndex(index => index + 1);
      return;
    }
    if (!canCreate || !allViewed) return;
    submitting.current = true;
    try { await props.onSubmit({ assessmentId, type, anonymous: type === "PEER" && anonymous, rubricId, versionNumber, opensAt: fromDateTimeInput(opening), dueAt: fromDateTimeInput(deadline) }); }
    catch (error) {
      toast.error("Unable to create review", {
        description: error instanceof Error ? error.message : "Please try again. Your selections have been preserved.",
        position: "top-right", duration: 6000,
      });
    }
    finally { submitting.current = false; }
  };
  return <Dialog open onOpenChange={open => { if (!open && !props.pending) props.onClose(); }}>
    <DialogContent className={`flex max-h-[90dvh] w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden rounded-xl p-0 sm:max-w-[1080px] ${reviewingRubric && questions.length > 0 ? "md:h-[90dvh]" : ""}`} showCloseButton={!props.pending} onCloseAutoFocus={event => { event.preventDefault(); props.onAfterClose(); }}>
      <DialogHeader className="shrink-0 border-b px-5 py-5 pr-12 text-left sm:px-7">
        <DialogTitle className="text-2xl font-bold tracking-tight"><span className="mr-3 inline-block size-3 rounded-full bg-[#1e40af]" />Create review</DialogTitle>
        {props.sessionName && <p className="text-sm font-medium text-blue-900 dark:text-blue-100">Session: {props.sessionName}</p>}
        <DialogDescription>{reviewingRubric ? "Review the rubric and confirm the review request." : "Configure the review request, then select Next to view its rubric."}</DialogDescription>
      </DialogHeader>
      <div ref={content} className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${reviewingRubric && questions.length > 0 ? "md:overflow-hidden" : ""}`}>
      <div className={`min-w-0 p-5 sm:p-7 ${reviewingRubric && questions.length > 0 ? "flex flex-col gap-4 md:h-full" : "space-y-5"}`}>
        <ol aria-label="Create review steps" className="flex flex-wrap gap-4 text-xs sm:text-sm">
          <li aria-current={!reviewingRubric ? "step" : undefined} className={!reviewingRubric ? "font-semibold text-blue-800 dark:text-blue-200" : "text-muted-foreground"}>1. Configure review</li>
          <li aria-current={reviewingRubric ? "step" : undefined} className={reviewingRubric ? "font-semibold text-blue-800 dark:text-blue-200" : "text-muted-foreground"}>2. Review rubric</li>
        </ol>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1"><h2 ref={stepTitle} tabIndex={-1} className="text-sm font-semibold uppercase tracking-wide text-[#00288e] dark:text-blue-200">{reviewingRubric ? "Review rubric" : "Review configuration"}</h2>{!reviewingRubric && <span className="text-xs text-muted-foreground">Fields marked * are required</span>}</div>
        {configuration.pending && <div role="status" aria-label="Loading review configuration" aria-busy="true" className="grid gap-5 sm:grid-cols-2">
          <span className="sr-only">Loading review configuration...</span>
          {!props.lockedAssessment && <div className="space-y-2 sm:col-span-2">
            <label htmlFor="peer-assessment" className="text-sm font-medium">Assessment to review</label>
            <select id="peer-assessment" className="h-11 w-full rounded-md bg-[#eff4ff] px-3 text-sm dark:bg-blue-950/30" value={assessmentId} onChange={event => { setAssessmentId(event.target.value); clear(); }}>
              {options.assessments.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </div>}
          <div aria-hidden="true" className="flex min-h-52 items-center justify-center sm:col-span-2">
            <LoaderCircle className="size-10 animate-spin text-[#1e40af] motion-reduce:animate-none dark:text-blue-300" />
          </div>
        </div>}
        {configuration.error && <Alert variant="destructive"><AlertTitle>Unable to load review configuration</AlertTitle><AlertDescription>{configuration.error.message}<Button type="button" variant="outline" onClick={configuration.retry}>Retry</Button></AlertDescription></Alert>}
        {!reviewingRubric && !configuration.pending && <AssignmentConfiguration disabledTypes={props.disabledTypes} disabledTypeReasons={props.disabledTypeReasons} lockedAssessment={props.lockedAssessment} opening={opening} openingError={openingError ?? scheduleErrors.openingError} onOpeningChange={value => { setOpening(value); clear(); }} formId="create-review-form" hideActions anonymous={anonymous} onAnonymousChange={value => { setAnonymous(value); clear(); }} options={options} type={type} assessmentId={assessmentId} rubricId={rubricId} versionNumber={versionNumber} deadline={deadline} pending={props.pending} deadlineError={deadlineError ?? scheduleErrors.deadlineError}
          onTypeChange={value => { setType(value); if (value !== "PEER") setAnonymous(false); clear(); }}
          onAssessmentChange={value => { setAssessmentId(value); clear(); }}
          onDeadlineChange={value => { setDeadline(value); clear(); }} onSubmit={submit} />}
        {props.error && <Alert variant="destructive"><AlertTitle>Unable to assign reviews</AlertTitle><AlertDescription>{props.error} Your selections have been preserved.</AlertDescription></Alert>}

        {reviewingRubric && questions.length > 0 ? <section className="grid min-h-0 min-w-0 gap-5 md:flex-1 md:shrink md:grid-cols-[220px_minmax(0,1fr)] md:overflow-hidden" aria-label="Question rubric preview">
          <nav aria-label="Question rubrics" tabIndex={0} className="min-h-0 min-w-0 rounded-lg bg-slate-50 p-3 dark:bg-slate-900 md:overflow-y-auto md:overscroll-contain">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Questions ({questions.length})</h3><span className="rounded-full bg-blue-100 px-2 py-1 text-[10px] text-blue-900" aria-live="polite">{viewedIndices.length} of {questions.length} rubrics viewed</span></div>
            <p className="mb-4 text-xs leading-5 text-muted-foreground">View every rubric before creating the review.</p>
            <div className="flex gap-2 overflow-x-auto pb-1 md:flex-col md:overflow-x-visible">{questions.map((question,index) => <button key={question.questionId} type="button" aria-label={`View rubric for question ${index + 1}`} aria-current={index === questionIndex ? "step" : undefined} disabled={props.pending} onClick={() => setQuestionIndex(index)} className={`min-w-36 rounded-lg border-l-[3px] p-3 text-left text-xs transition-colors md:min-w-0 ${index === questionIndex ? "border-blue-700 bg-blue-100/70 text-blue-950 dark:bg-blue-950 dark:text-blue-100" : "border-transparent bg-background hover:bg-blue-50"}`}>
              <span className="flex items-center justify-between gap-2"><strong>Question {index + 1}</strong>{viewedIndices.includes(index) ? <Eye className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400" /> : <Circle className="size-4 shrink-0 text-slate-400" />}</span>
              <span className="mt-1 block text-[11px] text-muted-foreground">{index === questionIndex ? "Active" : viewedIndices.includes(index) ? "Viewed" : "Not viewed"}</span>
            </button>)}</div>
          </nav>
          <div key={currentQuestion?.questionId} role="region" aria-label="Selected question and rubric" tabIndex={0} className="min-h-0 min-w-0 space-y-5 md:overflow-y-auto md:overscroll-contain md:pr-2">
            <div><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-blue-900 dark:text-blue-200" aria-live="polite">Question {questionIndex + 1} of {questions.length}</p><p className="whitespace-pre-wrap break-words rounded-lg bg-[#eff4ff] p-4 text-sm font-semibold leading-6 dark:bg-blue-950/30">{currentQuestion?.questionContent}</p></div>
            {currentQuestion?.rubric && currentQuestion.versionNumber && !currentQuestion.error
              ? <ReviewRubricTable rubric={currentQuestion.rubric} versionNumber={currentQuestion.versionNumber} />
              : <Alert variant="destructive"><AlertTitle>Question rubric unavailable</AlertTitle><AlertDescription>{currentQuestion?.error ?? "Configure this question's rubric in Assessment before creating a review."}</AlertDescription></Alert>}
            {!canCreate && assessment?.rubricBindingMessage && <p className="text-sm text-destructive">{assessment.rubricBindingMessage}</p>}
          </div>
        </section> : reviewingRubric && rubric ? <ReviewRubricTable rubric={rubric} versionNumber={versionNumber} /> : !hasRubric && !configuration.pending && !configuration.error ? <Alert variant="destructive"><AlertTitle>No valid rubric for this assessment</AlertTitle><AlertDescription>{assessment?.rubricBindingMessage ?? "Configure the assessment rubric and version before creating a review request."}</AlertDescription></Alert> : null}
      </div>
      </div>
      <DialogFooter className="mx-0 mb-0 shrink-0 flex-wrap items-center gap-3 border-t bg-background px-5 py-5 sm:px-7"><p className="mr-auto text-xs text-muted-foreground">{reviewingRubric && questions.length > 0 ? allViewed ? "All question rubrics viewed" : `View ${questions.length - viewedIndices.length} more rubrics before creating` : "Existing assignments and results are retained"}</p><Button variant="outline" disabled={props.pending} onClick={props.onClose}>Cancel</Button>{reviewingRubric && <Button type="button" variant="outline" disabled={props.pending} onClick={() => { setReviewedConfiguration(undefined); props.onClearError(); }}><ArrowLeft className="size-4" />Back</Button>}
        {reviewingRubric && questions.length > 0 && <Button type="button" variant="outline" disabled={props.pending || questionIndex === 0} onClick={() => setQuestionIndex(index => index - 1)}>Previous question</Button>}
        {reviewingRubric ? <Button key={lastQuestion ? "create" : "next-question"} type="button" disabled={props.pending || props.disabledTypes?.includes(type) || (lastQuestion && (!canCreate || !allViewed))} onClick={submit} className="bg-[#1e40af] text-white hover:bg-blue-900">{props.pending ? "Creating review..." : lastQuestion ? "Create review" : "Next question"}{lastQuestion ? <Check className="size-4" /> : <ArrowRight className="size-4" />}</Button>
          : <Button key="next" type="submit" form="create-review-form" disabled={props.pending || !canPreview || props.disabledTypes?.includes(type)} className="bg-[#1e40af] text-white hover:bg-blue-900">Next</Button>}</DialogFooter>
    </DialogContent>
  </Dialog>;
}
