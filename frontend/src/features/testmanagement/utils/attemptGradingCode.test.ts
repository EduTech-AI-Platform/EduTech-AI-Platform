import { describe, expect, it } from "vitest";
import type {
  AttemptGradingItemDTO,
  CodeReviewDTO,
  CodeReviewTestDTO,
  CodeTestStatus,
} from "@/features/testmanagement/types/attemptGrading";
import {
  codeLanguageLabel,
  codeNotice,
  codeRunSummary,
  codeTestName,
  codeTestPointsLabel,
  codeTestStatusLabel,
  passedTestCount,
} from "@/features/testmanagement/utils/attemptGrading.utils";

function test(overrides: Partial<CodeReviewTestDTO> = {}): CodeReviewTestDTO {
  return {
    testCaseId: "t-1",
    kind: "SAMPLE",
    position: 1,
    verdict: "PASSED",
    worth: 0.2,
    earned: 0.2,
    elapsedMillis: 300,
    ...overrides,
  };
}

function review(overrides: Partial<CodeReviewDTO> = {}): CodeReviewDTO {
  return {
    language: "JAVA",
    state: "COMPLETED",
    tests: [test()],
    ...overrides,
  };
}

function item(
  overrides: Partial<AttemptGradingItemDTO> = {},
): AttemptGradingItemDTO {
  return {
    assessmentQuestionId: "q-1",
    orderIndex: 1,
    type: "CODING",
    prompt: "Multiply",
    points: 1,
    status: "AUTO_GRADED",
    awarded: 0.2,
    answerText: "class Main {}",
    choices: [],
    manualVersion: 0,
    code: review(),
    ...overrides,
  };
}

describe("code review helpers", () => {
  it("names every result in plain words", () => {
    const labels: Record<CodeTestStatus, string> = {
      PASSED: "Passed",
      WRONG_ANSWER: "Wrong answer",
      TIME_LIMIT_EXCEEDED: "Time limit exceeded",
      MEMORY_LIMIT_EXCEEDED: "Memory limit exceeded",
      OUTPUT_LIMIT_EXCEEDED: "Output limit exceeded",
      RUNTIME_ERROR: "Runtime error",
      UNKNOWN: "Unknown result",
    };
    for (const [status, label] of Object.entries(labels)) {
      expect(codeTestStatusLabel(status as CodeTestStatus)).toBe(label);
    }
  });

  it("falls back to the unknown label for a result it has never heard of", () => {
    expect(codeTestStatusLabel("SOMETHING_NEW" as CodeTestStatus)).toBe(
      "Unknown result",
    );
  });

  it("labels languages and leaves a missing one out", () => {
    expect(codeLanguageLabel("JAVA")).toBe("Java");
    expect(codeLanguageLabel("CPP")).toBe("C++");
    expect(codeLanguageLabel("PYTHON")).toBe("Python");
    expect(codeLanguageLabel("COBOL")).toBe("COBOL");
    expect(codeLanguageLabel(null)).toBeNull();
    expect(codeLanguageLabel(undefined)).toBeNull();
  });

  it("names tests by kind and position, or by order when the test is gone", () => {
    expect(codeTestName(test({ kind: "SAMPLE", position: 2 }), 0)).toBe(
      "Sample 2",
    );
    expect(codeTestName(test({ kind: "HIDDEN", position: 1 }), 5)).toBe(
      "Hidden 1",
    );
    expect(codeTestName(test({ kind: null, position: 0 }), 3)).toBe("Test 4");
  });

  it("shows earned over worth with two decimals", () => {
    expect(codeTestPointsLabel(test({ earned: 0.2, worth: 0.2 }))).toBe(
      "0.20 / 0.20",
    );
    expect(codeTestPointsLabel(test({ earned: 0, worth: 0.8 }))).toBe(
      "0.00 / 0.80",
    );
    expect(codeTestPointsLabel(test({ earned: 2, worth: 10 }))).toBe(
      "2.00 / 10.00",
    );
  });

  it("counts passed tests and words the summary in singular and plural", () => {
    const mixed = review({
      tests: [test(), test({ testCaseId: "t-2", verdict: "WRONG_ANSWER" })],
    });
    expect(passedTestCount(mixed)).toBe(1);
    expect(codeRunSummary(mixed)).toBe("Passed 1 of 2 tests");
    expect(codeRunSummary(review())).toBe("Passed 1 of 1 test");
    expect(codeRunSummary(review({ tests: [] }))).toBe("Passed 0 of 0 tests");
  });
});

describe("codeNotice", () => {
  it("has nothing to say for a completed run with results", () => {
    expect(codeNotice(item())).toBeNull();
  });

  it("has nothing to say for a compile error because the error is shown instead", () => {
    expect(
      codeNotice(item({ code: review({ state: "COMPILE_ERROR", tests: [] }) })),
    ).toBeNull();
  });

  it("says no code was submitted for a blank answer, whatever the run says", () => {
    expect(codeNotice(item({ answerText: "   " }))).toBe(
      "No code was submitted.",
    );
    expect(codeNotice(item({ answerText: null, code: null }))).toBe(
      "No code was submitted.",
    );
  });

  it("says details are missing when the grading service gave none", () => {
    expect(codeNotice(item({ code: null }))).toBe(
      "Run details are not available for this answer.",
    );
  });

  it("explains an answer that was not run, depending on who grades it", () => {
    const notRun = review({ state: "NOT_RUN", tests: [] });

    expect(codeNotice(item({ status: "PENDING_MANUAL", code: notRun }))).toBe(
      "This answer was not run automatically, so a person grades it.",
    );
    expect(codeNotice(item({ status: "MANUAL_GRADED", code: notRun }))).toBe(
      "This answer was not run automatically, so a person grades it.",
    );
    expect(codeNotice(item({ status: "AUTO_GRADED", code: notRun }))).toBe(
      "This answer was not run automatically.",
    );
  });

  it("says no results were recorded for a completed run without tests", () => {
    expect(codeNotice(item({ code: review({ tests: [] }) }))).toBe(
      "No test results were recorded.",
    );
  });
});
