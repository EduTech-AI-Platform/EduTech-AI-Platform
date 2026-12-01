import { formatReviewScore } from "../../utils/review_display.utils";
import { useState } from "react";
import { Info, ListChecks, LockKeyhole, ShieldCheck } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardHeader } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { answerProgress, criterionDraft, scoreError } from "../../utils/review_scoring.utils";
import type { AssignedReviewAnswerPreview } from "../../types/assigned_review";
import type { ReviewAnswerResult, ReviewDraft } from "../../types/review_scoring";

interface Props {
  answer: AssignedReviewAnswerPreview;
  questionNumber?: number;
  draft: ReviewDraft;
  results: ReviewAnswerResult[];
  studentResults?: ReviewAnswerResult[];
  readOnly: boolean;
  editableResults?: boolean;
  compareStudentReview?: boolean;
  pending: boolean;
  onChange: (answerId: string, criterionId: string, score: string, comment: string) => void;
}
export function ReviewCriteriaForm({ answer, draft, results, studentResults, readOnly, editableResults = false, compareStudentReview = false, pending, onChange, questionNumber = 1 }: Props) {
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const progress = answerProgress(answer, draft, results);
  const locked = readOnly || (!editableResults && results.some(result => result.answerId === answer.id));
  return <div className="min-w-0 space-y-4">
    <Card className="rounded-xl border border-slate-200 bg-background shadow-none dark:border-slate-800"><CardHeader className="space-y-3">
      <div className="flex items-start justify-between gap-4"><div className="min-w-0"><h2 className="flex items-start gap-2 text-lg font-semibold leading-6"><ListChecks className="mt-0.5 size-5 shrink-0 text-[#00288e] dark:text-blue-200" />Rubric for Question {questionNumber}: Version {answer.rubric.versionNumber ?? "Snapshot"}</h2><p className="mt-2 flex items-center gap-1 font-mono text-[10px] text-muted-foreground"><LockKeyhole className="size-3" />Immutable snapshot · {answer.rubric.criteria.length} criteria</p></div><div className="text-right"><p className="text-[10px] uppercase leading-4 tracking-wide">Current question score</p><p className="mt-2 whitespace-nowrap font-mono text-2xl font-bold tabular-nums text-[#00288e] dark:text-blue-200">{formatReviewScore(progress.totalScore)}<span className="ml-1 text-xs font-normal text-foreground">/ 10.0</span></p></div></div>
      <p className="flex items-start gap-2 rounded-md bg-[#eff4ff] p-3 text-xs leading-5 text-muted-foreground dark:bg-blue-950/30"><Info className="mt-0.5 size-4 shrink-0 text-[#00288e] dark:text-blue-200" /><span>Maximum question score: <strong>10 points</strong>. Score all {answer.rubric.criteria.length} criteria before submitting. Each question is scored independently; comments are optional.</span></p>
    </CardHeader></Card>
    {answer.rubric.criteria.map((criterion, index) => {
      const value = criterionDraft(draft, answer.id, criterion.id, results);
      const original = (studentResults ?? results).find(item => item.answerId === answer.id)?.criteria.find(item => item.criterionId === criterion.id);
      const error = !locked && (touched[criterion.id] || value.score !== "") ? scoreError(value.score, criterion.maxScore) : undefined;
      const inputId = `score-${answer.id}-${criterion.id}`;
      return <section key={criterion.id} className={`review-stitch-criterion min-w-0 space-y-4 rounded-lg border border-slate-200 bg-background p-4 shadow-none dark:border-slate-800 ${error ? "ring-1 ring-destructive/50" : ""}`}>
        <div><div className="flex items-start justify-between gap-2"><h3 className="flex min-w-0 items-start gap-2 text-base font-semibold leading-6"><span className="mt-0.5 rounded bg-[#e5eeff] px-1.5 text-xs font-medium text-[#00288e] dark:bg-blue-950 dark:text-blue-200">{String(index + 1).padStart(2, "0")}</span>{criterion.name}</h3><Badge className="shrink-0 rounded bg-[#e5eeff] text-[10px] font-normal text-foreground dark:bg-blue-950">Maximum {criterion.maxScore.toFixed(1)} pts</Badge></div><p id={`${inputId}-description`} className="mt-2 text-xs leading-5 text-muted-foreground">{criterion.description}</p></div>
        <div className={compareStudentReview ? "grid items-start gap-4 sm:grid-cols-2" : "space-y-4"}>
          {compareStudentReview && <aside aria-label={`Student review criterion ${index + 1}`} className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900">
            <h4 className="text-xs font-semibold">Đánh giá của sinh viên · Chỉ đọc</h4>
            <p className="font-mono font-semibold tabular-nums">{original ? formatReviewScore(original.score) : "Chưa có điểm"} / {criterion.maxScore.toFixed(1)}</p>
            <p className="whitespace-pre-wrap break-words text-xs leading-6">{original?.comment || "Không có nhận xét"}</p>
          </aside>}
          <div className="min-w-0 space-y-4">
          {compareStudentReview && <h4 className="text-xs font-semibold text-[#00288e] dark:text-blue-200">Đánh giá của giảng viên · Chấm tay / AI</h4>}
        <div className="flex flex-wrap items-center justify-between gap-3"><Label htmlFor={inputId} className="text-xs font-normal">Criterion score {index + 1}<span className="text-destructive">*</span></Label><div className="flex items-center gap-2"><Input id={inputId} type="text" inputMode="decimal" autoComplete="off" placeholder="—.—" value={value.score} readOnly={locked} disabled={pending} onChange={event => onChange(answer.id, criterion.id, event.target.value, value.comment)} onBlur={() => setTouched(current => ({ ...current, [criterion.id]: true }))} aria-invalid={!!error} aria-describedby={`${inputId}-description${error ? ` ${inputId}-error` : ""}`} className="h-10 w-24 border-transparent bg-[#eff4ff] text-right font-mono text-xl font-semibold tabular-nums dark:bg-blue-950/30" /><span className="text-xs tabular-nums text-muted-foreground">/ {criterion.maxScore.toFixed(1)}</span></div></div>
        {error && <p id={`${inputId}-error`} className="text-xs text-destructive">{error}</p>}
        <div className="space-y-2"><Label htmlFor={`${inputId}-comment`} className="text-xs font-normal">Criterion comment {index + 1} (Optional)</Label><Textarea id={`${inputId}-comment`} rows={3} value={value.comment} readOnly={locked} disabled={pending} onChange={event => onChange(answer.id, criterion.id, value.score, event.target.value)} placeholder="Comment on this criterion..." className="min-h-20 resize-y border-transparent bg-[#eff4ff] text-xs leading-6 dark:bg-blue-950/30" /></div>
          </div>
        </div>
      </section>;
    })}
    <div className="flex items-start gap-2 rounded-lg bg-[#eff4ff] p-4 text-xs leading-5 text-muted-foreground dark:bg-blue-950/30" aria-live="polite"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#00288e] dark:text-blue-200" /><p>{progress.completed}/{progress.totalCriteria} valid criteria{locked ? " · View saved results only" : " · Unsubmitted scores remain on this screen only. Drafts are not saved automatically."}</p></div>
  </div>;
}
