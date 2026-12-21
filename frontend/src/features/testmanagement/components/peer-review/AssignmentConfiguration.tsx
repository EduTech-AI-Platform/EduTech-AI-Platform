import { LoaderCircle, ShieldCheck, Shuffle } from "lucide-react";
import type { FormEvent } from "react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Card, CardContent } from "@/shared/components/ui/card";
import type { ReviewAssignmentOptions, ReviewRequestType } from "@/features/testmanagement/types/peer_review";
import { reviewDateTimeMinimum } from "../../utils/review_schedule.utils";

interface Props {
  disabledTypes?: ReviewRequestType[];
  disabledTypeReasons?: Partial<Record<ReviewRequestType, string>>;
  options: ReviewAssignmentOptions;
  type: ReviewRequestType;
  onTypeChange: (value: ReviewRequestType) => void;
  assessmentId: string;
  rubricId: string;
  versionNumber: number;
  opening?: string;
  openingError?: string;
  onOpeningChange?: (value: string) => void;
  deadline: string;
  pending: boolean;
  deadlineError?: string;
  onAssessmentChange: (value: string) => void;
  onDeadlineChange: (value: string) => void;
  onSubmit: () => void;
  children?: React.ReactNode;
  anonymous: boolean;
  onAnonymousChange: (value: boolean) => void;
  formId?: string;
  hideActions?: boolean;
  lockedAssessment?: boolean;
}
const selectClass =
  "h-11 w-full min-w-0 rounded-md border border-transparent bg-[#eff4ff] px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-60 dark:border-input dark:bg-blue-950/30";
export function AssignmentConfiguration(props: Props) {
  const rubric = props.options.rubrics.find(
    (item) => item.id === props.rubricId,
  );
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    props.onSubmit();
  };
  return (
    <Card className="border-0 bg-transparent py-0 shadow-none">
      <CardContent className="space-y-5 px-0">
        <form id={props.formId} onSubmit={submit} className="space-y-5">
          <fieldset
            disabled={props.pending}
            className="grid min-w-0 gap-4 sm:grid-cols-2"
          >
            {!props.lockedAssessment && <div className="min-w-0 space-y-2">
              <Label htmlFor="peer-assessment">Assessment to review</Label>
              <select
                id="peer-assessment"
                className={selectClass}
                value={props.assessmentId}
                onChange={(event) =>
                  props.onAssessmentChange(event.target.value)
                }
                required
              >
                {props.options.assessments.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </div>}
            <div className="min-w-0 space-y-2">
              <Label id="peer-type-label">Review type</Label>
              <div className="flex min-h-11 w-full min-w-0 flex-wrap gap-1 rounded-md border border-transparent bg-[#eff4ff] p-1 dark:border-input dark:bg-blue-950/30" role="radiogroup" aria-labelledby="peer-type-label">
                {(["PEER", "SELF", "INSTRUCTOR"] as const).map(type => <label key={type} title={props.disabledTypes?.includes(type) ? props.disabledTypeReasons?.[type] ?? "Already created for this session. Open Manage reviews." : undefined} className={`flex min-h-9 min-w-0 flex-1 cursor-pointer items-center justify-center rounded px-2 text-center text-xs font-medium has-focus-visible:ring-2 has-focus-visible:ring-blue-500 ${props.disabledTypes?.includes(type) ? "cursor-not-allowed opacity-50" : ""} ${props.type === type ? "bg-[#1e40af] text-white shadow-sm" : "text-muted-foreground"}`}><input type="radio" name="review-type" className="sr-only" aria-describedby={props.disabledTypeReasons?.[type] ? `peer-type-${type}-reason` : undefined} disabled={props.disabledTypes?.includes(type)} checked={props.type === type} value={type} onChange={() => props.onTypeChange(type)} />{type} — {type === "PEER" ? "Peer review" : type === "SELF" ? "Self-assessment" : "Instructor grading"}{props.disabledTypes?.includes(type) ? props.disabledTypeReasons?.[type] ? " (Unavailable)" : " (Created)" : ""}</label>)}
              </div>
              {Object.entries(props.disabledTypeReasons ?? {}).map(([type, reason]) => <p key={type} id={`peer-type-${type}-reason`} className="text-xs text-muted-foreground">{reason}</p>)}
            </div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="peer-anonymous">Anonymous</Label>
              <label className="flex h-11 w-full min-w-0 cursor-pointer items-center gap-3 rounded-md border border-transparent bg-[#eff4ff] px-3 text-sm has-disabled:cursor-default has-disabled:opacity-50 has-focus-visible:ring-2 has-focus-visible:ring-blue-500 dark:border-input dark:bg-blue-950/30">
                <input id="peer-anonymous" type="checkbox" className="size-4 shrink-0 accent-blue-700" aria-describedby="peer-anonymous-help" checked={props.type === "PEER" && props.anonymous} disabled={props.type !== "PEER" || props.pending} onChange={event => props.onAnonymousChange(event.target.checked)} />
                <span>Hide reviewer and author identities</span>
              </label>
              <p id="peer-anonymous-help" className="text-xs text-muted-foreground">Anonymity is not used for SELF or INSTRUCTOR reviews.</p>
            </div>
            {props.onOpeningChange && <div className="min-w-0 space-y-2">
              <Label htmlFor="peer-opening">Opening date <span className="text-xs font-normal text-muted-foreground">(Optional)</span></Label>
              <Input id="peer-opening" type="datetime-local" value={props.opening ?? ""}
                min={reviewDateTimeMinimum()} max="9999-12-31T23:59"
                onChange={event => props.onOpeningChange?.(event.target.value)}
                className="h-11 bg-[#eff4ff] dark:bg-blue-950/30" aria-invalid={!!props.openingError}
                aria-describedby={props.openingError ? "peer-opening-error" : "peer-opening-help"} />
              {props.openingError ? <p id="peer-opening-error" className="text-xs text-destructive">{props.openingError}</p>
                : <p id="peer-opening-help" className="text-xs text-muted-foreground">Leave blank to open immediately after creation.</p>}
            </div>}
            <div className="min-w-0 space-y-2">
              <Label htmlFor="peer-deadline">
                End date{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  (Optional)
                </span>
              </Label>
              <Input
                id="peer-deadline"
                type="datetime-local"
                min={reviewDateTimeMinimum(props.opening)} max="9999-12-31T23:59"
                value={props.deadline}
                onChange={(event) => props.onDeadlineChange(event.target.value)}
                className="h-11 bg-[#eff4ff] dark:bg-blue-950/30"
                aria-invalid={!!props.deadlineError}
                aria-describedby={
                  props.deadlineError ? "peer-deadline-error" : undefined
                }
              />
              {props.deadlineError && (
                <p
                  id="peer-deadline-error"
                  className="text-xs text-destructive"
                >
                  {props.deadlineError}
                </p>
              )}
            </div>

          </fieldset>
          {!props.hideActions && <div className="flex flex-col items-start justify-between gap-4 pt-1 sm:flex-row sm:items-center">
            <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-800 dark:text-emerald-300" />
              Existing assignments retained · No duplicates
            </p>
            <Button
              type="submit"
              size="lg"
              disabled={props.pending || !props.assessmentId || !rubric}
              className="h-11 w-full bg-[#1e40af] text-white shadow-sm hover:bg-blue-900 sm:w-auto"
            >
              {props.pending ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                <Shuffle />
              )}
              {props.pending ? "Creating review..." : "Create review"}
            </Button>
          </div>}
        </form>
        {props.children}
      </CardContent>
    </Card>
  );
}
