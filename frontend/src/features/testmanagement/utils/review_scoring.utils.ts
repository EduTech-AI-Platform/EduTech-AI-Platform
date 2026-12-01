import type {
  AssignedReviewAnswerPreview,
  AssignedReviewPreview,
} from "../types/assigned_review";
import type {
  ReviewAnswerResult,
  ReviewCriterionDraft,
  ReviewDraft,
  ReviewScoreBatch,
} from "../types/review_scoring";

export function scoreError(raw: string, max: number): string | undefined {
  if (!raw.trim()) return "A score is required. Zero is valid.";
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(raw.trim()))
    return "Enter a valid number with at most 2 decimal places.";
  const value = Number(raw.replace(",", "."));
  if (!Number.isFinite(value) || value < 0 || value > max)
    return `Score must be between 0 and ${max}.`;
}
export function criterionDraft(
  draft: ReviewDraft,
  answerId: string,
  criterionId: string,
  results: ReviewAnswerResult[],
): ReviewCriterionDraft {
  const saved = results
    .find((item) => item.answerId === answerId)
    ?.criteria.find((item) => item.criterionId === criterionId);
  return (
    draft[answerId]?.[criterionId] ?? {
      score: saved ? String(saved.score) : "",
      comment: saved?.comment ?? "",
    }
  );
}
export function answerProgress(
  answer: AssignedReviewAnswerPreview,
  draft: ReviewDraft,
  results: ReviewAnswerResult[],
) {
  let completed = 0;
  let cents = 0;
  for (const criterion of answer.rubric.criteria) {
    const value = criterionDraft(draft, answer.id, criterion.id, results);
    if (!scoreError(value.score, criterion.maxScore)) {
      completed++;
      cents += Math.round(Number(value.score.replace(",", ".")) * 100);
    }
  }
  return {
    completed,
    totalCriteria: answer.rubric.criteria.length,
    totalScore: cents / 100,
    complete: completed === answer.rubric.criteria.length && completed > 0,
  };
}
export function rubricError(
  assignment: AssignedReviewPreview,
): string | undefined {
  if (!assignment.answers.length)
    return "This submission has no answers to review.";
  if (
    new Set(assignment.answers.map((answer) => answer.id)).size !==
    assignment.answers.length
  )
    return "Duplicate answer data.";
  for (const answer of assignment.answers) {
    const criteria = answer.rubric.criteria;
    if (
      !criteria.length ||
      new Set(criteria.map((item) => item.id)).size !== criteria.length ||
      criteria.some(
        (item) =>
          !Number.isFinite(item.maxScore) ||
          item.maxScore <= 0 ||
          !!scoreError(String(item.maxScore), 10),
      ) ||
      criteria.reduce(
        (sum, item) => sum + Math.round(item.maxScore * 100),
        0,
      ) !== 1000
    ) {
      return "Each question rubric must have valid criteria with a maximum total of 10 points.";
    }
  }
}
export function buildScoreBatch(
  assignment: AssignedReviewPreview,
  draft: ReviewDraft,
  results: ReviewAnswerResult[],
): ReviewScoreBatch {
  if (
    rubricError(assignment) ||
    assignment.answers.some(
      (answer) => !answerProgress(answer, draft, results).complete,
    )
  )
    throw new Error(
      "Score every criterion for every question before submitting.",
    );
  return {
    answers: assignment.answers.map((answer) => ({
      requestId:
        results.find((result) => result.answerId === answer.id)?.requestId ??
        crypto.randomUUID(),
      answerId: answer.id,
      type: assignment.type ?? "PEER",
      criteria: answer.rubric.criteria.map((criterion) => {
        const value = criterionDraft(draft, answer.id, criterion.id, results);
        return {
          criterionId: criterion.id,
          score: Number(value.score.replace(",", ".")),
          comment: value.comment.trim() || null,
        };
      }),
    })),
  };
}
