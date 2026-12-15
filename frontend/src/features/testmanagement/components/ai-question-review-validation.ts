import type { QuestionDTO } from "@/features/testmanagement/types";

export function validateAiDrafts(questions: QuestionDTO[]): string | null {
  if (!questions.length) return "Keep at least one question to save.";
  for (const [index, question] of questions.entries()) {
    const label = `Question ${index + 1}`;
    if (!question.content?.trim() || question.content.length > 10000) return `${label}: content must be between 1 and 10,000 characters.`;
    if (question.points == null || !Number.isFinite(question.points) || question.points < 0.25 || question.points > 100 || !/^\d+(\.\d{1,2})?$/.test(String(question.points))) return `${label}: points must be between 0.25 and 100, with at most two decimal places.`;
    if ((question.explanation?.length ?? 0) > 10000) return `${label}: explanation must not exceed 10,000 characters.`;
    if (question.quizType === "SHORT_ANSWER") {
      if (!question.answer?.trim() || question.answer.length > 2000) return `${label}: enter an answer (maximum 2,000 characters).`;
      continue;
    }
    const options = question.options ?? [];
    if (options.length < 2 || options.length > 10 || options.some((option) => !option.content?.trim() || option.content.length > 2000)) return `${label}: provide 2–10 valid answers, each up to 2,000 characters.`;
    const normalized = options.map((option) => option.content!.trim().replace(/\s+/g, " ").toLowerCase());
    if (new Set(normalized).size !== normalized.length) return `${label}: answers must be unique.`;
    const correct = options.filter((option) => option.isCorrect).length;
    if (question.quizType === "MULTIPLE_CHOICE" ? correct < 2 : correct !== 1) return `${label}: select ${question.quizType === "MULTIPLE_CHOICE" ? "at least two correct answers" : "one correct answer"}.`;
    if (question.quizType === "TRUE_FALSE" && (normalized.length !== 2 || !normalized.includes("true") || !normalized.includes("false"))) return `${label}: provide both True and False answers.`;
  }
  return null;
}
