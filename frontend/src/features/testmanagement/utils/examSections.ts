import type { AttemptQuestionDTO } from "@/features/testmanagement/types/attempt";
import {
  isChoiceQuestion,
  type PickedAnswers,
} from "@/features/testmanagement/utils/attempt.utils";
import {
  isCodeAnswered,
  isCodeQuestion,
} from "@/features/testmanagement/utils/attemptCode";
import {
  hasText,
  isTextQuestion,
  wordCount,
  type TextAnswers,
} from "@/features/testmanagement/utils/attemptText";

export interface ExamSection {
  type: string;
  label: string;
  questions: AttemptQuestionDTO[];
}

export interface EssayShortfall {
  number: number;
  words: number;
  minWords: number;
}

export const CODING_SECTION_TYPE = "CODING";

const SECTION_LABEL: Record<string, string> = {
  QUIZ: "Quiz",
  ESSAY: "Essay",
  [CODING_SECTION_TYPE]: "Coding",
};

export function groupIntoSections(
  questions: AttemptQuestionDTO[],
): ExamSection[] {
  const sections: ExamSection[] = [];
  const ordered = [...questions].sort((a, b) => a.orderIndex - b.orderIndex);
  for (const question of ordered) {
    let section = sections.find((item) => item.type === question.type);
    if (!section) {
      section = {
        type: question.type,
        label: SECTION_LABEL[question.type] ?? question.type,
        questions: [],
      };
      sections.push(section);
    }
    section.questions.push(question);
  }
  return sections;
}

export function countAnswered(
  questions: AttemptQuestionDTO[],
  picked: PickedAnswers,
  texts: TextAnswers,
): number {
  return questions.filter(
    (question) => isAnswerable(question) && isAnswered(question, picked, texts),
  ).length;
}

export function isAnswerable(question: AttemptQuestionDTO): boolean {
  return (
    isChoiceQuestion(question) ||
    isTextQuestion(question) ||
    isCodeQuestion(question)
  );
}

export function isAnswered(
  question: AttemptQuestionDTO,
  picked: PickedAnswers,
  texts: TextAnswers,
): boolean {
  if (isCodeQuestion(question)) {
    return isCodeAnswered(question, texts[question.id]);
  }
  return isTextQuestion(question)
    ? hasText(texts[question.id])
    : (picked[question.id] ?? []).length > 0;
}

export function questionKind(question: AttemptQuestionDTO): string {
  if (question.type === "ESSAY") return "open-ended";
  if (question.type === "CODING") return "coding";
  switch (question.quizType) {
    case "MULTIPLE_CHOICE":
      return "multiple choice";
    case "TRUE_FALSE":
      return "true or false";
    case "SHORT_ANSWER":
      return "short answer";
    default:
      return "single choice";
  }
}

export function examProgress(
  questions: AttemptQuestionDTO[],
  picked: PickedAnswers,
  texts: TextAnswers,
) {
  const answerable = questions.filter(isAnswerable);
  const answered = answerable.filter((question) =>
    isAnswered(question, picked, texts),
  );
  const unansweredNumbers = questions.flatMap((question, index) =>
    isAnswerable(question) && !isAnswered(question, picked, texts)
      ? [index + 1]
      : [],
  );
  const percent = answerable.length
    ? Math.round((answered.length / answerable.length) * 100)
    : 0;
  return {
    total: answerable.length,
    answered: answered.length,
    unansweredNumbers,
    percent,
  };
}

export function essayShortfalls(
  questions: AttemptQuestionDTO[],
  texts: TextAnswers,
): EssayShortfall[] {
  return questions.flatMap((question, index) => {
    const text = texts[question.id];
    if (question.type !== "ESSAY" || !question.minWords || !hasText(text)) {
      return [];
    }
    const words = wordCount(text);
    return words < question.minWords
      ? [{ number: index + 1, words, minWords: question.minWords }]
      : [];
  });
}
