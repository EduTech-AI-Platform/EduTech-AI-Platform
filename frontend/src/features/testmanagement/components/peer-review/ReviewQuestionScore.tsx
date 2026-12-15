import { ListChecks, LockKeyhole } from "lucide-react";
import { formatReviewScore } from "../../utils/review_display.utils";
import type { AssignedReviewAnswerPreview } from "../../types/assigned_review";

export function ReviewQuestionScore({ answer, questionNumber, score }: {
  answer: AssignedReviewAnswerPreview;
  questionNumber: number;
  score: number;
}) {
  return <div className="flex items-start justify-between gap-4"><div className="min-w-0"><h2 className="flex items-start gap-2 text-lg font-semibold leading-6"><ListChecks className="mt-0.5 size-5 shrink-0 text-[#00288e] dark:text-blue-200" />Rubric for Question {questionNumber}</h2><p className="mt-2 flex items-center gap-1 font-mono text-[10px] text-muted-foreground"><LockKeyhole className="size-3" />Immutable snapshot · {answer.rubric.criteria.length} criteria</p></div><div className="text-right"><p className="text-[10px] uppercase leading-4 tracking-wide">Current question score</p><p className="mt-2 whitespace-nowrap font-mono text-2xl font-bold tabular-nums text-[#00288e] dark:text-blue-200">{formatReviewScore(score)}<span className="ml-1 text-xs font-normal text-foreground">/ 10.0</span></p></div></div>;
}
