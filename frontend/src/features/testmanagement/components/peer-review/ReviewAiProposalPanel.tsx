import { useId, useState } from "react";
import { CheckCircle2, LoaderCircle, PencilLine, Sparkles, TriangleAlert } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";

interface Props {
  questionNumber?: number;
  buttonOnly?: boolean;
  hasAcceptedAnswers?: boolean;
  compact?: boolean;
  available: boolean;
  pending: boolean;
  disabled: boolean;
  hasDraft: boolean;
  hasProposal: boolean;
  edited: boolean;
  error?: string;
  onGenerate: () => void;
}

export function ReviewAiProposalPanel({ questionNumber, buttonOnly = false, hasAcceptedAnswers = false, compact = false, available, pending, disabled, hasDraft, hasProposal, edited, error, onGenerate }: Props) {
  const titleId = useId();
  const [replaceOpen, setReplaceOpen] = useState(false);
  const blocked = !available || pending || disabled;
  const generateButton = (<Button className={buttonOnly ? `h-11 w-full border border-purple-300 bg-purple-600 px-3.5 text-sm font-medium text-white hover:bg-purple-700 [&_svg]:size-4 ${pending ? "shadow-md ring-2 ring-purple-300/70 disabled:opacity-100" : ""}` : compact ? `col-span-2 h-auto w-full whitespace-normal border border-indigo-200 ${pending ? "min-h-12 bg-purple-600 px-4 py-3 text-sm font-semibold text-white shadow-md ring-2 ring-purple-300/70 disabled:opacity-100 dark:bg-purple-700" : "min-h-9 bg-white text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950 dark:text-indigo-200"}` : `h-auto w-full whitespace-normal bg-purple-600 text-white hover:bg-purple-700 ${pending ? "min-h-12 px-5 py-3.5 text-sm font-semibold shadow-md ring-2 ring-purple-300/70 disabled:opacity-100" : "min-h-10"}`} disabled={blocked} onClick={() => hasDraft ? setReplaceOpen(true) : onGenerate()}>
      {pending ? <LoaderCircle className="size-5 shrink-0 animate-spin" /> : <Sparkles />}{pending ? (buttonOnly ? "AI grading in progress…" : "Generating proposal…") : buttonOnly ? "Grade entire submission with AI" : "Generate Gemini proposal"}
    </Button>);
  const confirmation = (<Dialog open={replaceOpen} onOpenChange={setReplaceOpen}>
      <DialogContent><DialogHeader><DialogTitle>Replace current review draft?</DialogTitle><DialogDescription>{questionNumber ? `AI will replace scores and comments only for Question ${questionNumber}. Other questions and approved criteria stay unchanged.` : hasAcceptedAnswers ? "A successful AI proposal will replace only unaccepted criteria. Accepted criteria stay locked and unchanged." : "A successful AI proposal will replace scores and comments for all rubric-scored questions."} If generation fails, your current draft will be preserved.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => setReplaceOpen(false)}>Keep current draft</Button><Button disabled={blocked} onClick={() => { setReplaceOpen(false); onGenerate(); }}>Replace with AI proposal</Button></DialogFooter></DialogContent>
    </Dialog>);
  if (buttonOnly) return <>{generateButton}{confirmation}<Dialog open={pending}>
    <DialogContent showCloseButton={false} onEscapeKeyDown={event => event.preventDefault()} onPointerDownOutside={event => event.preventDefault()} className="sm:max-w-sm">
      <div role="status" aria-busy="true" className="flex flex-col items-center gap-5 py-6 text-center">
        <LoaderCircle aria-hidden="true" className="size-16 animate-spin text-purple-600" />
        <DialogHeader><DialogTitle className="text-center">AI grading in progress</DialogTitle><DialogDescription className="text-center">Please wait while AI grades the entire submission.</DialogDescription></DialogHeader>
      </div>
    </DialogContent>
  </Dialog></>;
  return <section aria-labelledby={titleId} aria-busy={pending} className={compact ? "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-900 dark:bg-indigo-950/20" : "space-y-4 rounded-xl border border-purple-200 bg-purple-50/70 p-5 dark:border-purple-900 dark:bg-purple-950/20"}>
    <div className="flex items-center gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-purple-600 text-white"><Sparkles className="size-5" /></span>
      <div><h2 id={titleId} className="text-sm font-bold">AI grading assistant</h2><p className="mt-0.5 text-xs text-purple-700 dark:text-purple-300">Powered by Gemini</p></div>
    </div>
    {!compact && <p className="text-xs leading-6 text-muted-foreground">Generate suggested scores and comments using the assigned rubric, then review and edit every criterion before submitting.</p>}
    {compact ? <p className="col-span-2 text-xs leading-5 text-muted-foreground">{questionNumber ? `Grade Question ${questionNumber} only. Other questions and approved criteria stay unchanged.` : "Suggested scores for unaccepted criteria. Accepted criteria stay locked and are excluded from AI grading."}</p> : <p className="rounded-lg border border-purple-100 bg-background/70 p-3 text-xs leading-5 dark:border-purple-900"><strong>{questionNumber ? `Question ${questionNumber}:` : "Entire submission:"}</strong> {questionNumber ? "Only this question is graded. Other questions stay unchanged." : "One proposal covers all rubric-scored questions."} AI does not submit or approve your review.</p>}
    {generateButton}
    <div aria-live="polite" className={`${compact ? "col-span-2 " : ""}text-xs leading-5`}>
      {!available ? <div className="space-y-2"><p>AI grading is unavailable in preview. Open an assigned review to use Gemini.</p><Button asChild variant="outline" className="h-auto whitespace-normal text-xs"><a href="/peer-reviews/my-assignments">Open assigned reviews</a></Button>{import.meta.env.DEV && <Button asChild variant="outline" className="h-auto whitespace-normal text-xs"><a href="/peer-reviews/submitted-works">View submitted demo work</a></Button>}</div>
        : pending ? <div role="status" className="space-y-2 rounded-lg border border-purple-200 bg-purple-100/90 p-3.5 text-purple-950 shadow-xs dark:border-purple-800 dark:bg-purple-950 dark:text-purple-100"><p className="flex items-center gap-2.5 text-sm font-semibold"><LoaderCircle className="size-5 shrink-0 animate-spin text-purple-700 dark:text-purple-300" /><span>{questionNumber ? `Analyzing Question ${questionNumber}.` : "Analyzing all unaccepted rubric criteria."} Editing is temporarily locked.</span></p><div className="h-1.5 w-full overflow-hidden rounded-full bg-purple-200 dark:bg-purple-900"><div className="h-full w-2/3 animate-pulse rounded-full bg-purple-600" /></div></div>
        : error ? <div role="alert" className="space-y-1 rounded-lg border border-red-200 bg-red-50 p-3 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100"><p className="flex items-center gap-2 font-semibold"><TriangleAlert className="size-4" />Unable to generate proposal</p><p>{error}</p><p>Your current scores and comments are preserved. Retry or continue manually.</p></div>
        : hasProposal ? <p className="flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">{edited ? <PencilLine className="mt-0.5 size-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0" />}{edited ? "AI proposal edited by you. Your changes will be included when you submit." : "Proposal ready. Suggested scores and comments are now editable in the rubric."}</p>
        : !compact ? <p>Generate a Gemini proposal or continue grading manually.</p> : null}
    </div>
    {confirmation}
  </section>;
}
