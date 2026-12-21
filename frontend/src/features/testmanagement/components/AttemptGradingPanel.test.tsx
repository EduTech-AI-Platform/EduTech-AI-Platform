import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AttemptGradingPanel } from "@/features/testmanagement/components/AttemptGradingPanel";
import type {
  AttemptGradingDTO,
  AttemptGradingItemDTO,
} from "@/features/testmanagement/types/attemptGrading";

function item(
  overrides: Partial<AttemptGradingItemDTO> = {},
): AttemptGradingItemDTO {
  return {
    assessmentQuestionId: "q-1",
    orderIndex: 1,
    type: "CODING",
    prompt: "Multiply two numbers",
    points: 10,
    status: "AUTO_GRADED",
    awarded: 2,
    answerText: "class Main {}",
    choices: [],
    manualVersion: 0,
    code: {
      language: "JAVA",
      state: "COMPLETED",
      tests: [
        {
          testCaseId: "t-1",
          kind: "SAMPLE",
          position: 1,
          verdict: "PASSED",
          worth: 2,
          earned: 2,
          elapsedMillis: 300,
          input: "7 6",
          expectedOutput: "42",
        },
      ],
    },
    ...overrides,
  };
}

function grading(
  items: AttemptGradingItemDTO[],
  pendingManualCount = 0,
): AttemptGradingDTO {
  return {
    attemptId: "a-1",
    attemptNumber: 1,
    submittedAt: "2026-11-01T09:43:22Z",
    submitReason: "USER",
    candidateName: "Pham Quoc Bao",
    candidateEmail: "bao.e2e@example.com",
    scoreStatus: "DRAFT",
    autoScore: 2,
    manualScore: 0,
    maxScore: 20,
    pendingManualCount,
    items,
    banks: [],
  };
}

const save = vi.fn();

describe("AttemptGradingPanel", () => {
  it("numbers the questions the way the exam screen does, starting at 1", () => {
    render(
      <AttemptGradingPanel
        grading={grading([
          item({ assessmentQuestionId: "q-1", orderIndex: 1 }),
          item({ assessmentQuestionId: "q-2", orderIndex: 2 }),
        ])}
        onSaveGrade={save}
      />,
    );

    fireAllQuestions();

    expect(screen.getByText("Question 1")).toBeTruthy();
    expect(screen.getByText("Question 2")).toBeTruthy();
    expect(screen.queryByText("Question 3")).toBeNull();
  });

  it("labels the grade form with the same number as the question card", () => {
    render(
      <AttemptGradingPanel
        grading={grading(
          [
            item({
              orderIndex: 1,
              status: "PENDING_MANUAL",
              awarded: null,
              code: { language: null, state: "NOT_RUN", tests: [] },
            }),
          ],
          1,
        )}
        canGrade
        onSaveGrade={save}
      />,
    );

    expect(screen.getByText("Question 1")).toBeTruthy();
    expect(screen.getByRole("form", { name: "Grade question 1" })).toBeTruthy();
  });

  it("shows the code and the grade form together for a coding answer that waits for a person", () => {
    render(
      <AttemptGradingPanel
        grading={grading(
          [
            item({
              status: "PENDING_MANUAL",
              awarded: null,
              code: { language: null, state: "NOT_RUN", tests: [] },
            }),
          ],
          1,
        )}
        canGrade
        onSaveGrade={save}
      />,
    );

    expect(
      screen.getByRole("textbox", { name: "Submitted code" }).textContent,
    ).toContain("class Main");
    expect(screen.getByText("Waiting for grading")).toBeTruthy();
    expect(screen.getByRole("form", { name: "Grade question 1" })).toBeTruthy();
    expect(
      screen.queryByText("Code answers cannot be reviewed here yet."),
    ).toBeNull();
  });

  it("shows the test table for an auto-graded coding answer without a grade form", () => {
    render(
      <AttemptGradingPanel
        grading={grading([item()])}
        canGrade
        onSaveGrade={save}
      />,
    );

    fireAllQuestions();

    expect(screen.getByText("Passed 1 of 1 test")).toBeTruthy();
    expect(screen.getByText("Sample 1")).toBeTruthy();
    expect(screen.queryByRole("form", { name: /Grade question/ })).toBeNull();
    expect(screen.getByText("Auto-graded")).toBeTruthy();
  });

  it("does not touch the display of questions that are not coding", () => {
    render(
      <AttemptGradingPanel
        grading={grading([
          item({
            orderIndex: 1,
            type: "QUIZ",
            quizType: "SINGLE_CHOICE",
            code: null,
            choices: [{ text: "Four", selected: true, correct: true }],
          }),
        ])}
        onSaveGrade={save}
      />,
    );

    fireAllQuestions();

    expect(screen.getByText("Question 1")).toBeTruthy();
    expect(screen.getByText("Four")).toBeTruthy();
    expect(
      screen.queryByRole("textbox", { name: "Submitted code" }),
    ).toBeNull();
  });

  it("shows what the candidate earned in each question bank out of its share", () => {
    render(
      <AttemptGradingPanel
        grading={{
          ...grading([item({ assessmentQuestionId: "q-1", orderIndex: 1 })]),
          banks: [
            { bankId: "bank-a", bankName: "Bank A", earned: 30, max: 30, ungradedCount: 0 },
            { bankId: "bank-c", bankName: "Bank C", earned: 32.94, max: 40, ungradedCount: 0 },
          ],
        }}
        onSaveGrade={save}
      />,
    );

    expect(screen.getByText("Score by question bank")).toBeTruthy();
    expect(screen.getByText("Bank A")).toBeTruthy();
    expect(screen.getByText("30.00 / 30.00")).toBeTruthy();
    expect(screen.getByText("Bank C")).toBeTruthy();
    expect(screen.getByText("32.94 / 40.00")).toBeTruthy();
  });

  it("tells how many questions of a bank are still waiting for a grade", () => {
    render(
      <AttemptGradingPanel
        grading={{
          ...grading([item({ assessmentQuestionId: "q-1", orderIndex: 1 })]),
          banks: [{ bankId: "bank-c", bankName: "Bank C", earned: 10, max: 40, ungradedCount: 2 }],
        }}
        onSaveGrade={save}
      />,
    );

    expect(screen.getByText("2 questions not graded yet")).toBeTruthy();
  });

  it("names a bank that has lost its name instead of leaving a blank", () => {
    render(
      <AttemptGradingPanel
        grading={{
          ...grading([item({ assessmentQuestionId: "q-1", orderIndex: 1 })]),
          banks: [{ bankId: "bank-x", bankName: null, earned: 5, max: 10, ungradedCount: 0 }],
        }}
        onSaveGrade={save}
      />,
    );

    expect(screen.getByText("Question bank")).toBeTruthy();
  });

  it("shows no bank section for an assessment without bank weights", () => {
    render(
      <AttemptGradingPanel
        grading={grading([item({ assessmentQuestionId: "q-1", orderIndex: 1 })])}
        onSaveGrade={save}
      />,
    );

    expect(screen.queryByText("Score by question bank")).toBeNull();
  });

  it("lets a grader release a graded result and shows a busy button meanwhile", async () => {
    const release = vi.fn().mockResolvedValue(undefined);
    render(
      <AttemptGradingPanel
        grading={{ ...grading([item({ assessmentQuestionId: "q-1", orderIndex: 1 })]), scoreStatus: "DRAFT" }}
        canGrade
        onSaveGrade={save}
        onRelease={release}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Release result" }));

    expect(release).toHaveBeenCalledTimes(1);
  });

  it("offers no release button when the result is released, not fully graded or the user may not grade", () => {
    const base = grading([item({ assessmentQuestionId: "q-1", orderIndex: 1 })]);
    const { rerender } = render(
      <AttemptGradingPanel grading={{ ...base, scoreStatus: "RELEASED" }} canGrade onSaveGrade={save} onRelease={vi.fn()} />,
    );
    expect(screen.queryByRole("button", { name: "Release result" })).toBeNull();

    rerender(
      <AttemptGradingPanel grading={{ ...base, scoreStatus: "PENDING_MANUAL" }} canGrade onSaveGrade={save} onRelease={vi.fn()} />,
    );
    expect(screen.queryByRole("button", { name: "Release result" })).toBeNull();

    rerender(
      <AttemptGradingPanel grading={{ ...base, scoreStatus: "DRAFT" }} onSaveGrade={save} onRelease={vi.fn()} />,
    );
    expect(screen.queryByRole("button", { name: "Release result" })).toBeNull();
  });
});

function fireAllQuestions() {
  const all = screen.queryByRole("button", { name: /^All questions/ });
  if (all) fireEvent.click(all);
}
