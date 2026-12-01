import { useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { AssignmentConfiguration } from "./AssignmentConfiguration";
import { RubricPreview } from "./RubricPreview";
import { fromDateTimeInput, toDateTimeInput } from "../../utils/assessment.utils";
import type { ReviewAllocationInput, ReviewAssignmentOptions } from "../../types/peer_review";

interface Props {
  options: ReviewAssignmentOptions;
  initialAssessmentId: string;
  initialType: "SELF" | "PEER";
  pending: boolean;
  error?: string;
  onClearError: () => void;
  onClose: () => void;
  onAfterClose: () => void;
  onSubmit: (input: ReviewAllocationInput) => Promise<void>;
}
function initialDeadline() {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  date.setHours(23, 59, 0, 0);
  return toDateTimeInput(date.toISOString());
}
export function CreateReviewRequestDialog(props: Props) {
  const submitting = useRef(false);
  const [anonymous, setAnonymous] = useState(false);
  const [assessmentId, setAssessmentId] = useState(props.initialAssessmentId);
  const [type, setType] = useState(props.initialType);
  const [deadline, setDeadline] = useState(initialDeadline);
  const [deadlineError, setDeadlineError] = useState<string>();
  const assessment = props.options.assessments.find(item => item.id === assessmentId);
  const rubricId = assessment?.rubricId ?? "";
  const versionNumber = assessment?.rubricVersionNumber ?? 0;
  const rubric = props.options.rubrics.find(item => item.id === rubricId);
  const hasRubric = !!rubric?.versions.some(version => version.number === versionNumber);
  const clear = () => { setDeadlineError(undefined); props.onClearError(); };
  const submit = async () => {
    if (props.pending || submitting.current || !hasRubric) return;
    setDeadlineError(undefined);
    if (deadline && (!Number.isFinite(new Date(deadline).getTime()) || new Date(deadline).getTime() <= Date.now())) {
      setDeadlineError("The deadline must be in the future.");
      return;
    }
    submitting.current = true;
    try { await props.onSubmit({ assessmentId, type, anonymous: type === "PEER" && anonymous, rubricId, versionNumber, dueAt: fromDateTimeInput(deadline) }); }
    catch { /* Parent mutation exposes the error; retain all draft fields. */ }
    finally { submitting.current = false; }
  };
  return <Dialog open onOpenChange={open => { if (!open && !props.pending) props.onClose(); }}>
    <DialogContent className="max-h-[90dvh] gap-6 overflow-y-auto rounded-lg p-5 sm:max-w-4xl sm:px-10 sm:py-7" showCloseButton={!props.pending} onCloseAutoFocus={event => { event.preventDefault(); props.onAfterClose(); }}>
      <DialogHeader className="mx-auto w-full sm:w-[94%]">
        <DialogTitle className="text-2xl font-bold tracking-tight"><span className="mr-3 inline-block size-3 rounded-full bg-[#1e40af]" />Create review</DialogTitle>
        <DialogDescription>Set up a self-assessment or peer review request for students.</DialogDescription>
      </DialogHeader>
      <div className="mx-auto w-full min-w-0 space-y-5 sm:w-[94%]">
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1"><h2 className="text-sm font-semibold uppercase tracking-wide text-[#00288e] dark:text-blue-200">Review configuration</h2><span className="text-xs text-muted-foreground">Fields marked * are required</span></div>
        <AssignmentConfiguration formId="create-review-form" hideActions anonymous={anonymous} onAnonymousChange={value => { setAnonymous(value); clear(); }} options={props.options} type={type} assessmentId={assessmentId} rubricId={rubricId} versionNumber={versionNumber} deadline={deadline} pending={props.pending} deadlineError={deadlineError}
          onTypeChange={value => { setType(value); if (value === "SELF") setAnonymous(false); clear(); }}
          onAssessmentChange={value => { setAssessmentId(value); clear(); }}
          onDeadlineChange={value => { setDeadline(value); clear(); }} onSubmit={submit}>
          {props.error && <Alert variant="destructive"><AlertTitle>Unable to assign reviews</AlertTitle><AlertDescription>{props.error} Your selections have been preserved.</AlertDescription></Alert>}
        </AssignmentConfiguration>
        {assessment?.rubricBindingDemo && <Alert><AlertTitle>Temporary demo rubric binding</AlertTitle><AlertDescription>The assessment-to-rubric binding is configured in the frontend for this demo and is not saved to the assessment. Criteria come from the rubric API; creating reviews still uses the live backend.</AlertDescription></Alert>}
        {hasRubric ? <div className="space-y-3"><p className="text-xs text-muted-foreground">{assessment?.rubricBindingDemo ? "Rubric from the temporary demo configuration." : "Rubric linked to this assessment. Configure it in Assessment; it cannot be changed here."}</p><RubricPreview rubric={rubric} versionNumber={versionNumber} /></div> : <Alert variant="destructive"><AlertTitle>No valid rubric for this assessment</AlertTitle><AlertDescription>{assessment?.rubricBindingMessage ?? "Configure the assessment rubric and version before creating a review request."}</AlertDescription></Alert>}
      </div>
      <DialogFooter className="mx-auto w-full flex-wrap items-center gap-3 border-t pt-4 sm:w-[94%]"><p className="mr-auto text-xs text-muted-foreground">Existing assignments and results are retained</p><Button variant="outline" disabled={props.pending} onClick={props.onClose}>Cancel</Button><Button type="submit" form="create-review-form" disabled={props.pending || !hasRubric} className="bg-[#1e40af] text-white hover:bg-blue-900">{props.pending ? "Creating review..." : "Create review"}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
