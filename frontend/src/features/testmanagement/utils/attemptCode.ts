import type {
  AttemptAnswerInput,
  AttemptCodingDTO,
  AttemptCodingTemplateDTO,
  AttemptQuestionDTO,
} from "@/features/testmanagement/types/attempt";
import {
  charLimit,
  hasText,
  isTextQuestion,
  type TextAnswers,
} from "@/features/testmanagement/utils/attemptText";

export const MAX_CODE_CHARS = 100_000;

const MILLISECONDS_PER_SECOND = 1000;

const LANGUAGE_LABEL: Record<string, string> = {
  JAVA: "Java",
};

export function isCodeQuestion(question: AttemptQuestionDTO): boolean {
  return question.type === "CODING";
}

export function holdsTypedText(question: AttemptQuestionDTO): boolean {
  return isTextQuestion(question) || isCodeQuestion(question);
}

export function typedTextLimit(question: AttemptQuestionDTO): number {
  return isCodeQuestion(question) ? MAX_CODE_CHARS : charLimit(question);
}

export function codeTemplate(
  question: AttemptQuestionDTO,
): AttemptCodingTemplateDTO | null {
  return question.coding?.templates[0] ?? null;
}

export function starterCode(question: AttemptQuestionDTO): string {
  return codeTemplate(question)?.starterCode ?? "";
}

export function languageLabel(language: string): string {
  return LANGUAGE_LABEL[language] ?? language;
}

export function limitsLabel(coding: AttemptCodingDTO): string {
  return (
    "Time limit " +
    coding.timeLimitMs / MILLISECONDS_PER_SECOND +
    " s · Memory limit " +
    coding.memoryLimitMb +
    " MB"
  );
}

export function isCodeAnswered(
  question: AttemptQuestionDTO,
  code: string | null | undefined,
): boolean {
  return (
    codeTemplate(question) !== null &&
    hasText(code) &&
    (code ?? "").trim() !== starterCode(question).trim()
  );
}

export function withStarterCode(
  questions: AttemptQuestionDTO[],
  texts: TextAnswers,
): TextAnswers {
  const filled: TextAnswers = { ...texts };
  for (const question of questions.filter(isCodeQuestion)) {
    if (filled[question.id] === undefined && codeTemplate(question)) {
      filled[question.id] = starterCode(question);
    }
  }
  return filled;
}

export function codeAnswersToSend(
  questions: AttemptQuestionDTO[],
  confirmed: TextAnswers,
  texts: TextAnswers,
): AttemptAnswerInput[] {
  return questions
    .filter(isCodeQuestion)
    .filter(
      (question) =>
        isCodeAnswered(question, texts[question.id]) ||
        hasText(confirmed[question.id]),
    )
    .map((question) => {
      const answered = isCodeAnswered(question, texts[question.id]);
      return {
        questionId: question.id,
        selectedOptionIds: [],
        text: answered ? texts[question.id].slice(0, MAX_CODE_CHARS) : null,
        language: answered ? (codeTemplate(question)?.language ?? null) : null,
      };
    });
}
