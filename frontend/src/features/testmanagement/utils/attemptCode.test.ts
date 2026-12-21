import { describe, expect, it } from "vitest";
import type {
  AttemptDTO,
  AttemptQuestionDTO,
} from "@/features/testmanagement/types/attempt";
import {
  MAX_CODE_CHARS,
  codeAnswersToSend,
  isCodeAnswered,
  limitsLabel,
  withStarterCode,
} from "@/features/testmanagement/utils/attemptCode";
import {
  browserStorage,
  loadDraft,
  saveDraft,
} from "@/features/testmanagement/utils/attemptDraft";
import {
  examProgress,
  isAnswered,
} from "@/features/testmanagement/utils/examSections";

const STARTER =
  "public class Main {\n    public static void main(String[] args) {\n    }\n}\n";
const SOLUTION =
  "public class Main {\n    public static void main(String[] args) {\n        System.out.println(42);\n    }\n}\n";

function codingQuestion(id: string, withTemplate = true): AttemptQuestionDTO {
  return {
    id,
    orderIndex: 0,
    type: "CODING",
    content: "Multiply two numbers",
    points: 10,
    coding: {
      inputDescription: "Two integers",
      outputDescription: "Their product",
      constraints: null,
      timeLimitMs: 1500,
      memoryLimitMb: 128,
      templates: withTemplate
        ? [{ language: "JAVA", starterCode: STARTER }]
        : [],
      samples: [{ input: "7 6", expectedOutput: "42" }],
    },
  };
}

const essay: AttemptQuestionDTO = {
  id: "essay-1",
  orderIndex: 1,
  type: "ESSAY",
  content: "Explain polymorphism",
  points: 5,
};

describe("a coding answer", () => {
  it("is not an answer while it is still the starter code", () => {
    const question = codingQuestion("code-1");

    expect(isCodeAnswered(question, STARTER)).toBe(false);
    expect(isCodeAnswered(question, STARTER + "\n\n")).toBe(false);
    expect(isCodeAnswered(question, "   ")).toBe(false);
    expect(isCodeAnswered(question, undefined)).toBe(false);
  });

  it("becomes an answer as soon as the code differs from the starter", () => {
    expect(isCodeAnswered(codingQuestion("code-1"), SOLUTION)).toBe(true);
  });

  it("cannot be given when the question offers no language", () => {
    expect(isCodeAnswered(codingQuestion("code-1", false), SOLUTION)).toBe(
      false,
    );
  });
});

describe("starter code", () => {
  it("fills only the coding questions that have no code yet", () => {
    const questions = [
      codingQuestion("code-1"),
      codingQuestion("code-2"),
      essay,
    ];

    const filled = withStarterCode(questions, { "code-2": SOLUTION });

    expect(filled["code-1"]).toBe(STARTER);
    expect(filled["code-2"]).toBe(SOLUTION);
    expect(filled["essay-1"]).toBeUndefined();
  });

  it("keeps an empty editor empty instead of bringing the starter back", () => {
    const filled = withStarterCode([codingQuestion("code-1")], {
      "code-1": "",
    });

    expect(filled["code-1"]).toBe("");
  });

  it("does not invent code for a question without a template", () => {
    const filled = withStarterCode([codingQuestion("code-1", false)], {});

    expect(filled["code-1"]).toBeUndefined();
  });
});

describe("code answers sent to the server", () => {
  const questions = [codingQuestion("code-1"), essay];

  it("carry the code and its language", () => {
    const sent = codeAnswersToSend(questions, {}, { "code-1": SOLUTION });

    expect(sent).toEqual([
      {
        questionId: "code-1",
        selectedOptionIds: [],
        text: SOLUTION,
        language: "JAVA",
      },
    ]);
  });

  it("send nothing for untouched starter code", () => {
    expect(codeAnswersToSend(questions, {}, { "code-1": STARTER })).toEqual([]);
  });

  it("clear an answer that was saved before when the code goes back to the starter", () => {
    const sent = codeAnswersToSend(
      questions,
      { "code-1": SOLUTION },
      { "code-1": STARTER },
    );

    expect(sent).toEqual([
      {
        questionId: "code-1",
        selectedOptionIds: [],
        text: null,
        language: null,
      },
    ]);
  });

  it("never send more than the allowed number of characters", () => {
    const sent = codeAnswersToSend(
      questions,
      {},
      { "code-1": "x".repeat(MAX_CODE_CHARS + 50) },
    );

    expect(sent[0].text).toHaveLength(MAX_CODE_CHARS);
  });

  it("ignore questions that are not coding questions", () => {
    expect(codeAnswersToSend([essay], {}, { "essay-1": "words" })).toEqual([]);
  });
});

describe("progress", () => {
  it("counts a coding question once its code differs from the starter", () => {
    const questions = [codingQuestion("code-1"), essay];

    expect(isAnswered(questions[0], {}, { "code-1": STARTER })).toBe(false);
    expect(isAnswered(questions[0], {}, { "code-1": SOLUTION })).toBe(true);
    expect(examProgress(questions, {}, { "code-1": SOLUTION })).toMatchObject({
      total: 2,
      answered: 1,
      unansweredNumbers: [2],
    });
  });
});

describe("the draft on this device", () => {
  function attemptWith(question: AttemptQuestionDTO): AttemptDTO {
    return {
      id: "attempt-1",
      assessmentId: "assessment-1",
      assessmentTitle: "Java coding",
      attemptNumber: 1,
      status: "IN_PROGRESS",
      startedAt: "2026-11-01T10:00:00Z",
      deadlineAt: "2026-11-01T11:00:00Z",
      remainingSeconds: 3600,
      questions: [question],
      answers: [],
    };
  }

  it("keeps the code a candidate typed", () => {
    const question = codingQuestion("code-1");
    const storage = browserStorage();
    saveDraft(storage, "attempt-1", {
      picked: {},
      flagged: [],
      texts: { "code-1": SOLUTION },
    });

    expect(loadDraft(storage, attemptWith(question))?.texts).toEqual({
      "code-1": SOLUTION,
    });
  });

  it("cuts code that is longer than the limit", () => {
    const question = codingQuestion("code-1");
    const storage = browserStorage();
    saveDraft(storage, "attempt-1", {
      picked: {},
      flagged: [],
      texts: { "code-1": "x".repeat(MAX_CODE_CHARS + 10) },
    });

    expect(
      loadDraft(storage, attemptWith(question))?.texts["code-1"],
    ).toHaveLength(MAX_CODE_CHARS);
  });
});

describe("limits label", () => {
  it("shows seconds and megabytes", () => {
    expect(limitsLabel(codingQuestion("code-1").coding!)).toBe(
      "Time limit 1.5 s · Memory limit 128 MB",
    );
  });
});
