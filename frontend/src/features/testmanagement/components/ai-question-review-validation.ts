import type { QuestionDTO } from "@/features/testmanagement/types";

export function validateAiDrafts(questions: QuestionDTO[]): string | null {
  if (!questions.length) return "Keep at least one question to save.";
  for (const [index, question] of questions.entries()) {
    const label = `Question ${index + 1}`;
    if (!question.content?.trim() || question.content.length > 10000) return `${label}: content must be between 1 and 10,000 characters.`;
    if (question.points == null || !Number.isFinite(question.points) || question.points < 0.25 || question.points > 100 || !/^\d+(\.\d{1,2})?$/.test(String(question.points))) return `${label}: points must be between 0.25 and 100, with at most two decimal places.`;
    if ((question.explanation?.length ?? 0) > 10000) return `${label}: explanation must not exceed 10,000 characters.`;
    if (question.type === "ESSAY") {
      const criteria = question.rubricCriteria ?? [];
      if ((question.rubricTitle?.length ?? 0) > 255 || !criteria.length || criteria.some((criterion) => !criterion.name?.trim() || criterion.name.length > 255 || (criterion.description?.length ?? 0) > 2000 || !Number.isFinite(criterion.maxScore) || criterion.maxScore <= 0 || criterion.maxScore > 10 || !/^\d+(\.\d{1,2})?$/.test(String(criterion.maxScore))) || Math.abs(criteria.reduce((sum, criterion) => sum + criterion.maxScore, 0) - 10) > 0.001) return `${label}: provide valid rubric criteria totaling 10 points.`;
      continue;
    }
    if (question.type === "CODING") {
      const config = question.codingConfig;
      const cases = config?.testCases ?? [];
      if (!config || !config.languages?.length || new Set(config.languages.map(item => item.language)).size !== config.languages.length || !Number.isInteger(config.timeLimitMs) || config.timeLimitMs < 100 || config.timeLimitMs > 30000 || !Number.isInteger(config.memoryLimitMb) || config.memoryLimitMb < 16 || config.memoryLimitMb > 2048 || cases.length > 100 || !cases.some((item) => item.visibility === "SAMPLE") || !cases.some((item) => item.visibility === "HIDDEN") || cases.some((item) => !item.input?.trim() || item.input.length > 50000 || !item.expectedOutput?.trim() || item.expectedOutput.length > 50000 || !Number.isFinite(item.points) || item.points < 0 || item.points > 100 || !/^\d+(\.\d{1,2})?$/.test(String(item.points))) || Math.abs(cases.reduce((sum, item) => sum + item.points, 0) - question.points) > 0.001) return `${label}: provide a language, valid limits, sample and hidden test cases whose points equal the question points.`;
      continue;
    }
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
