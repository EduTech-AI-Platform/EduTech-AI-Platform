import { Info, LoaderCircle, ShieldCheck, Shuffle } from "lucide-react";
import type { FormEvent } from "react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Card, CardContent } from "@/shared/components/ui/card";
import type { ReviewAssignmentOptions } from "@/features/testmanagement/types/peer_review";

interface Props {
  options: ReviewAssignmentOptions;
  type: "SELF" | "PEER";
  onTypeChange: (value: "SELF" | "PEER") => void;
  assessmentId: string;
  rubricId: string;
  versionNumber: number;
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
        <div className="flex items-start gap-3 rounded-lg bg-[#eff4ff] p-4 dark:bg-blue-950/40">
          <Info className="mt-0.5 size-5 shrink-0 text-blue-800 dark:text-blue-300" />
          <div>
            <h2 className="text-sm font-semibold text-blue-900 dark:text-blue-100">
              {props.type === "SELF" ? "Self-assessment rules" : "Round-robin allocation rules"}
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {props.type === "SELF" ? "Each student with an eligible submission is assigned to review their own work." : "Only students with eligible submissions participate. Each submission is assigned in full to another student. PEER uses automatic allocation and does not allow self-review."}
            </p>
          </div>
        </div>
        <form id={props.formId} onSubmit={submit} className="space-y-5">
          <fieldset
            disabled={props.pending}
            className="grid min-w-0 gap-4 sm:grid-cols-2"
          >
            <div className="min-w-0 space-y-2">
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
            </div>
            <div className="min-w-0 space-y-2">
              <Label id="peer-type-label">Review type</Label>
              <div className="flex h-11 w-full min-w-0 gap-1 rounded-md border border-transparent bg-[#eff4ff] p-1 dark:border-input dark:bg-blue-950/30" role="radiogroup" aria-labelledby="peer-type-label">
                {(["PEER", "SELF"] as const).map(type => <label key={type} className={`flex min-w-0 flex-1 cursor-pointer items-center justify-center rounded px-2 text-xs font-medium has-focus-visible:ring-2 has-focus-visible:ring-blue-500 ${props.type === type ? "bg-[#1e40af] text-white shadow-sm" : "text-muted-foreground"}`}><input type="radio" name="review-type" className="sr-only" checked={props.type === type} value={type} onChange={() => props.onTypeChange(type)} />{type} — {type === "PEER" ? "Peer review" : "Self-assessment"}</label>)}
              </div>
            </div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="peer-deadline">
                Deadline{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  (Optional)
                </span>
              </Label>
              <Input
                id="peer-deadline"
                type="datetime-local"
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
            <div className="min-w-0 space-y-2">
              <Label htmlFor="peer-anonymous">Anonymous</Label>
              <label className="flex h-11 w-full min-w-0 cursor-pointer items-center gap-3 rounded-md border border-transparent bg-[#eff4ff] px-3 text-sm has-disabled:cursor-default has-disabled:opacity-50 has-focus-visible:ring-2 has-focus-visible:ring-blue-500 dark:border-input dark:bg-blue-950/30">
                <input id="peer-anonymous" type="checkbox" className="size-4 shrink-0 accent-blue-700" aria-describedby="peer-anonymous-help" checked={props.type === "PEER" && props.anonymous} disabled={props.type === "SELF" || props.pending} onChange={event => props.onAnonymousChange(event.target.checked)} />
                <span>Hide reviewer and author identities</span>
              </label>
              <p id="peer-anonymous-help" className="text-xs text-muted-foreground">Anonymity is not used for SELF reviews.</p>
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
