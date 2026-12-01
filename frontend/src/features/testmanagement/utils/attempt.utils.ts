import type {
  AttemptAnswerInput,
  AttemptDTO,
  AttemptQuestionDTO,
} from "@/features/testmanagement/types/attempt";

export type PickedAnswers = Record<string, string[]>;

export function isChoiceQuestion(question: AttemptQuestionDTO): boolean {
  return (
    question.type === "QUIZ" &&
    ["SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE"].includes(
      question.quizType ?? "",
    )
  );
}

export function startingAnswers(attempt: AttemptDTO): PickedAnswers {
  const picked: PickedAnswers = {};
  for (const saved of attempt.answers) {
    picked[saved.questionId] = [...saved.selectedOptionIds];
  }
  return picked;
}

export function pickOption(
  question: AttemptQuestionDTO,
  picked: PickedAnswers,
  optionId: string,
): PickedAnswers {
  const current = picked[question.id] ?? [];
  if (question.quizType === "MULTIPLE_CHOICE") {
    const next = current.includes(optionId)
      ? current.filter((id) => id !== optionId)
      : [...current, optionId];
    return { ...picked, [question.id]: next };
  }
  return { ...picked, [question.id]: [optionId] };
}

export function answeredCount(
  questions: AttemptQuestionDTO[],
  picked: PickedAnswers,
): number {
  return questions.filter((question) => (picked[question.id] ?? []).length > 0)
    .length;
}

function sameSelection(a: string[] = [], b: string[] = []): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

function asInput(questionId: string, selected: string[]): AttemptAnswerInput {
  return { questionId, selectedOptionIds: [...selected], text: null };
}

export function pendingChanges(
  questions: AttemptQuestionDTO[],
  confirmed: PickedAnswers,
  latest: PickedAnswers,
): AttemptAnswerInput[] {
  return questions
    .filter(isChoiceQuestion)
    .filter(
      (question) => !sameSelection(confirmed[question.id], latest[question.id]),
    )
    .map((question) => asInput(question.id, latest[question.id] ?? []));
}

export function applyChanges(
  confirmed: PickedAnswers,
  sent: AttemptAnswerInput[],
): PickedAnswers {
  const next = { ...confirmed };
  for (const answer of sent) {
    if (answer.selectedOptionIds.length === 0) delete next[answer.questionId];
    else next[answer.questionId] = [...answer.selectedOptionIds];
  }
  return next;
}

export function answersToSend(
  questions: AttemptQuestionDTO[],
  confirmed: PickedAnswers,
  picked: PickedAnswers,
): AttemptAnswerInput[] {
  return questions
    .filter(isChoiceQuestion)
    .filter(
      (question) =>
        (picked[question.id] ?? []).length > 0 ||
        (confirmed[question.id] ?? []).length > 0,
    )
    .map((question) => asInput(question.id, picked[question.id] ?? []));
}

export function secondsLeft(endsAt: number, now: number): number {
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}

export function formatClock(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = hours > 0 ? [hours, minutes, seconds] : [minutes, seconds];
  return parts.map((part) => String(part).padStart(2, "0")).join(":");
}
