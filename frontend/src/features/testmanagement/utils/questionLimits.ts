export const QUESTION_LIMITS = {
  statement: 10_000,
  explanation: 10_000,
  expectedAnswer: 2_000,
  optionContent: 2_000,
  codingDescription: 10_000,
  starterCode: 30_000,
  testCaseText: 50_000,
} as const;

export const MONITORING_TEXT_LIMITS = {
  reviewNote: 2_000,
  reviewReason: 2_000,
  decisionReason: 2_000,
} as const;
