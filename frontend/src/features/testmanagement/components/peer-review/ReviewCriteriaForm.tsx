import type { ReactNode } from "react";
import { ReviewQuestionScore } from "./ReviewQuestionScore";
import { CriterionLevelStrip } from "./CriterionLevelStrip";
import { formatReviewScore } from "../../utils/review_display.utils";
import { useState } from "react";
import { Info, ShieldCheck, GraduationCap, UserRound, CheckCircle2, PencilLine } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardHeader } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { answerProgress, commentError, criterionDraft, scoreError, REVIEW_COMMENT_MAX_LENGTH } from "../../utils/review_scoring.utils";
import type { AssignedReviewAnswerPreview } from "../../types/assigned_review";
import type { ReviewAnswerResult, ReviewDraft } from "../../types/review_scoring";

interface Props {
  acceptedCriteria?: string[];
  onAcceptStudentReview?: (criterionId: string) => void;
  headerActions?: ReactNode;
  answer: AssignedReviewAnswerPreview;
  questionNumber?: number;
  draft: ReviewDraft;
  effectiveDraft?: ReviewDraft;
  results: ReviewAnswerResult[];
  studentResults?: ReviewAnswerResult[];
  readOnly: boolean;
  editableResults?: boolean;
  compareStudentReview?: boolean;
  pending: boolean;
  onChange: (answerId: string, criterionId: string, score: string, comment: string) => void;
}
export function ReviewCriteriaForm({ acceptedCriteria = [], onAcceptStudentReview, headerActions, answer, draft, effectiveDraft, results, studentResults, readOnly, editableResults = false, compareStudentReview = false, pending, onChange, questionNumber = 1 }: Props) {
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const progress = answerProgress(answer, effectiveDraft ?? draft, results);
  const formLocked = readOnly || (!editableResults && results.some(result => result.answerId === answer.id));
  return <div className="min-w-0 space-y-4">
    {headerActions}
    <Card className="rounded-xl border border-slate-200 bg-background shadow-sm dark:border-slate-800"><CardHeader className="space-y-3">
      <ReviewQuestionScore answer={answer} questionNumber={questionNumber} score={progress.totalScore} />
      {!compareStudentReview && <p className="flex items-start gap-2 rounded-md bg-[#eff4ff] p-3 text-xs leading-5 text-muted-foreground dark:bg-blue-950/30"><Info className="mt-0.5 size-4 shrink-0 text-[#00288e] dark:text-blue-200" /><span>Maximum question score: <strong>10 points</strong>. Score all {answer.rubric.criteria.length} criteria before submitting. Each question is scored independently; a comment is required for every criterion.</span></p>}
    </CardHeader></Card>
    {answer.rubric.criteria.map((criterion, index) => {
      const questionMax = answer.rubric.criteria.reduce((sum, c) => sum + c.maxScore, 0) || 10;
      const criterionWeightPercent = questionMax > 0 ? Math.round((criterion.maxScore / questionMax) * 1000) / 10 : undefined;
      const accepted = acceptedCriteria.includes(criterion.id);
      const locked = formLocked || accepted;
      const value = criterionDraft(draft, answer.id, criterion.id, results);
      const original = (studentResults ?? results).find(item => item.answerId === answer.id)?.criteria.find(item => item.criterionId === criterion.id);
      const error = !locked && (touched[criterion.id] || value.score !== "") ? scoreError(value.score, criterion.maxScore) : undefined;
      const commentValidation = !locked && touched[`${criterion.id}-comment`] ? commentError(value.comment) : undefined;
      const comparable = !accepted && !!original && !scoreError(value.score, criterion.maxScore);
      const changed = comparable && Number(value.score.replace(",", ".")) !== original.score;
      const inputId = `score-${answer.id}-${criterion.id}`;
      return <section key={criterion.id} className={`review-stitch-criterion min-w-0 space-y-4 rounded-lg border border-slate-200 bg-background p-4 shadow-none dark:border-slate-800 ${error || commentValidation ? "ring-1 ring-destructive/50" : ""}`}>
        <div><div className={compareStudentReview ? "flex flex-wrap items-start justify-between gap-2" : "flex items-start justify-between gap-2"}><h3 className={`flex flex-wrap min-w-0 items-center gap-2 text-base font-semibold leading-6 `}><span className="mt-0.5 rounded bg-[#e5eeff] px-1.5 text-xs font-medium text-[#00288e] dark:bg-blue-950 dark:text-blue-200">{String(index + 1).padStart(2, "0")}</span><span>{criterion.name}</span>{criterionWeightPercent !== undefined && <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-medium text-[#00288e] dark:bg-blue-950 dark:text-blue-200">Weight: {criterionWeightPercent}%</span>}</h3>{compareStudentReview && !readOnly && <Button size="sm" variant="outline" aria-label={`Approve student criterion ${index + 1}`} className={`ml-auto ${accepted ? "border-slate-300 bg-slate-200 text-slate-500 disabled:opacity-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400" : "border-emerald-300 text-emerald-800"}`} disabled={pending || accepted || !original || !!scoreError(String(original.score), criterion.maxScore) || !!commentError(original.comment)} onClick={() => onAcceptStudentReview?.(criterion.id)}><CheckCircle2 />{accepted ? "Approved" : "Approve"}</Button>}{compareStudentReview && comparable && <Badge className={changed ? "shrink-0 gap-1 bg-amber-50 text-amber-800" : "shrink-0 gap-1 bg-emerald-50 text-emerald-800"}>{changed ? <PencilLine className="size-3" /> : <CheckCircle2 className="size-3" />}{changed ? "Score adjusted" : "Score matches"}</Badge>}</div><p id={`${inputId}-description`} className="mt-2 text-xs leading-5 text-muted-foreground">{criterion.description}</p><CriterionLevelStrip levels={criterion.levels ?? []} score={value.score.trim() === "" || Number.isNaN(Number(value.score.replace(",", "."))) ? undefined : Number(value.score.replace(",", "."))} disabled={locked || pending} onPick={locked ? undefined : picked => onChange(answer.id, criterion.id, String(picked), value.comment)} /></div>
        <div className={compareStudentReview ? "space-y-3" : "space-y-4"}>
          {compareStudentReview && <aside aria-label={`Student review criterion ${index + 1}`} className="overflow-hidden rounded-md border border-blue-100 bg-[#eff4ff] dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3 border-b border-blue-100 px-3 py-3 dark:border-slate-700"><h4 className="flex items-start gap-2 text-xs font-semibold"><UserRound className="size-4 shrink-0 text-slate-500" />Student review · Read-only</h4><p className="whitespace-nowrap font-mono text-sm font-semibold tabular-nums text-[#00288e] dark:text-blue-200">{original ? formatReviewScore(original.score) : "—"}<span className="text-xs font-normal text-muted-foreground"> / {criterion.maxScore.toFixed(1)}</span></p></div>
            <p className="m-2 whitespace-pre-wrap break-words rounded bg-background/80 p-3 text-xs italic leading-6">{original?.comment || "No comment"}</p>
          </aside>}
          <div className={compareStudentReview ? `min-w-0 space-y-3 rounded-md border p-3 ${accepted ? "border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400" : "border-blue-300 dark:border-blue-800"}` : "min-w-0 space-y-4"}>
          {compareStudentReview && <h4 className="flex items-start gap-2 text-xs font-semibold text-[#00288e] dark:text-blue-200"><GraduationCap className="size-4 shrink-0" />Instructor review · Manual / AI</h4>}
        <div className="flex flex-wrap items-center justify-between gap-3"><Label htmlFor={inputId} className="text-xs font-normal">Criterion score {index + 1}<span className="text-destructive">*</span></Label><div className="flex items-center gap-2"><Input id={inputId} type="text" inputMode="decimal" autoComplete="off" placeholder="—.—" value={value.score} readOnly={locked} disabled={pending} onChange={event => onChange(answer.id, criterion.id, event.target.value, value.comment)} onBlur={() => setTouched(current => ({ ...current, [criterion.id]: true }))} aria-invalid={!!error} aria-describedby={`${inputId}-description${error ? ` ${inputId}-error` : ""}`} className={`h-10 w-24 border-transparent text-right font-mono text-xl font-semibold tabular-nums ${accepted ? "cursor-not-allowed bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400" : "bg-[#eff4ff] dark:bg-blue-950/30"}`} /><span className="text-xs tabular-nums text-muted-foreground">/ {criterion.maxScore.toFixed(1)}</span></div></div>
        {error && <p id={`${inputId}-error`} className="text-xs text-destructive">{error}</p>}
        <div className="space-y-2"><Label htmlFor={`${inputId}-comment`} className="text-xs font-normal">Criterion comment {index + 1}<span className="text-destructive">*</span></Label><Textarea id={`${inputId}-comment`} rows={3} maxLength={REVIEW_COMMENT_MAX_LENGTH} required={!locked} aria-invalid={!!commentValidation} aria-describedby={`${inputId}-comment-count${commentValidation ? ` ${inputId}-comment-error` : ""}`} onBlur={() => setTouched(current => ({ ...current, [`${criterion.id}-comment`]: true }))} value={value.comment} readOnly={locked} disabled={pending} onChange={event => onChange(answer.id, criterion.id, value.score, event.target.value)} placeholder="Comment on this criterion..." className={`min-h-20 resize-y border-transparent text-xs leading-6 ${accepted ? "cursor-not-allowed bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400" : "bg-[#eff4ff] dark:bg-blue-950/30"}`} /><p id={`${inputId}-comment-count`} className="text-right text-xs text-muted-foreground">{value.comment.length}/{REVIEW_COMMENT_MAX_LENGTH} characters</p>{commentValidation && <p id={`${inputId}-comment-error`} className="text-xs text-destructive">{commentValidation}</p>}</div>
          </div>
        </div>
      </section>;
    })}
    <div className="flex items-start gap-2 rounded-lg bg-[#eff4ff] p-4 text-xs leading-5 text-muted-foreground dark:bg-blue-950/30" aria-live="polite"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#00288e] dark:text-blue-200" /><p>{progress.completed}/{progress.totalCriteria} valid criteria{formLocked ? " · View saved results only" : " · Unsubmitted scores remain on this screen only. Drafts are not saved automatically."}</p></div>
  </div>;
}
