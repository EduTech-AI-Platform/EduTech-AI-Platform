import { useState } from "react";
import { CheckCircle2, LoaderCircle, PencilLine, Sparkles, TriangleAlert } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";

interface Props {
  available: boolean;
  pending: boolean;
  disabled: boolean;
  hasDraft: boolean;
  hasProposal: boolean;
  edited: boolean;
  error?: string;
  onGenerate: () => void;
}

export function ReviewAiProposalPanel({ available, pending, disabled, hasDraft, hasProposal, edited, error, onGenerate }: Props) {
  const [replaceOpen, setReplaceOpen] = useState(false);
  const blocked = !available || pending || disabled;
  return <section aria-labelledby="review-ai-title" aria-busy={pending} className="space-y-4 rounded-xl border border-purple-200 bg-purple-50/70 p-5 dark:border-purple-900 dark:bg-purple-950/20">
    <div className="flex items-center gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-purple-600 text-white"><Sparkles className="size-5" /></span>
      <div><h2 id="review-ai-title" className="text-sm font-bold">AI grading assistant</h2><p className="mt-0.5 text-xs text-purple-700 dark:text-purple-300">Powered by Gemini</p></div>
    </div>
    <p className="text-xs leading-6 text-muted-foreground">Generate suggested scores and comments using the assigned rubric, then review and edit every criterion before submitting.</p>
    <p className="rounded-lg border border-purple-100 bg-background/70 p-3 text-xs leading-5 dark:border-purple-900"><strong>Entire submission:</strong> one proposal covers all rubric-scored questions. AI does not submit or approve your review.</p>
    <Button className="h-auto min-h-10 w-full whitespace-normal bg-purple-600 text-white hover:bg-purple-700" disabled={blocked} onClick={() => hasDraft ? setReplaceOpen(true) : onGenerate()}>
      {pending ? <LoaderCircle className="animate-spin" /> : <Sparkles />}{pending ? "Generating proposal…" : "Generate Gemini proposal"}
    </Button>
    <div aria-live="polite" className="text-xs leading-5">
      {!available ? <div className="space-y-2"><p>Preview không gọi Gemini thật. Để chấm bằng AI, hãy mở một lượt đánh giá được giao trong màn chấm chính thức.</p><Button asChild variant="outline" className="h-auto whitespace-normal text-xs"><a href="/peer-reviews/my-assignments">Mở bài được giao để chấm bằng AI</a></Button>{import.meta.env.DEV && <Button asChild variant="outline" className="h-auto whitespace-normal text-xs"><a href="/peer-reviews/submitted-works">Xem bài đã nộp Alice / Bob từ Assessment</a></Button>}</div>
        : pending ? <p role="status" className="flex items-start gap-2 rounded-lg bg-purple-100 p-3 text-purple-900 dark:bg-purple-950 dark:text-purple-200"><LoaderCircle className="mt-0.5 size-4 shrink-0 animate-spin" />Analyzing all assigned answers and rubric criteria. Editing is temporarily locked.</p>
        : error ? <div role="alert" className="space-y-1 rounded-lg border border-red-200 bg-red-50 p-3 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100"><p className="flex items-center gap-2 font-semibold"><TriangleAlert className="size-4" />Unable to generate proposal</p><p>{error}</p><p>Your current scores and comments are preserved. Retry or continue manually.</p></div>
        : hasProposal ? <p className="flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">{edited ? <PencilLine className="mt-0.5 size-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0" />}{edited ? "AI proposal edited by you. Your changes will be included when you submit." : "Proposal ready. Suggested scores and comments are now editable in the rubric."}</p>
        : <p>Bấm Generate Gemini proposal để lấy đề xuất, hoặc tiếp tục chấm thủ công.</p>}
    </div>
    <Dialog open={replaceOpen} onOpenChange={setReplaceOpen}>
      <DialogContent><DialogHeader><DialogTitle>Replace current review draft?</DialogTitle><DialogDescription>A successful AI proposal will replace scores and comments for all rubric-scored questions. If generation fails, your current draft will be preserved.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => setReplaceOpen(false)}>Keep current draft</Button><Button disabled={blocked} onClick={() => { setReplaceOpen(false); onGenerate(); }}>Replace with AI proposal</Button></DialogFooter></DialogContent>
    </Dialog>
  </section>;
}
