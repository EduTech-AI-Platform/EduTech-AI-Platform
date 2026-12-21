import type {
  AttemptAnswerInput,
  AttemptDTO,
  AttemptQuestionDTO,
} from "@/features/testmanagement/types/attempt";

export type TextAnswers = Record<string, string>;

export const MAX_ESSAY_CHARS = 100_000;
export const MAX_SHORT_ANSWER_CHARS = 2_000;

export function isTextQuestion(question: AttemptQuestionDTO): boolean {
  return (
    question.type === "ESSAY" ||
    (question.type === "QUIZ" && question.quizType === "SHORT_ANSWER")
  );
}

export function charLimit(question: AttemptQuestionDTO): number {
  return question.type === "ESSAY" ? MAX_ESSAY_CHARS : MAX_SHORT_ANSWER_CHARS;
}

export function hasText(text: string | null | undefined): boolean {
  return (text ?? "").trim().length > 0;
}

export function wordCount(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function truncateToWords(
  text: string,
  maxWords: number | null | undefined,
): string {
  if (!maxWords || maxWords < 1) return text;
  const words = Array.from(text.matchAll(/\S+/g));
  if (words.length <= maxWords) return text;
  const last = words[maxWords - 1];
  return text.slice(0, (last.index ?? 0) + last[0].length);
}

export function limitAnswerText(
  question: AttemptQuestionDTO,
  text: string,
): string {
  const capped = text.slice(0, charLimit(question));
  return question.type === "ESSAY"
    ? truncateToWords(capped, question.maxWords)
    : capped;
}

export function startingTexts(attempt: AttemptDTO): TextAnswers {
  const texts: TextAnswers = {};
  for (const saved of attempt.answers) {
    if (saved.text && hasText(saved.text)) texts[saved.questionId] = saved.text;
  }
  return texts;
}

export function textAnswersToSend(
  questions: AttemptQuestionDTO[],
  confirmed: TextAnswers,
  texts: TextAnswers,
): AttemptAnswerInput[] {
  return questions
    .filter(isTextQuestion)
    .filter(
      (question) =>
        hasText(texts[question.id]) || hasText(confirmed[question.id]),
    )
    .map((question) => ({
      questionId: question.id,
      selectedOptionIds: [],
      text: hasText(texts[question.id])
        ? limitAnswerText(question, texts[question.id])
        : null,
    }));
}
