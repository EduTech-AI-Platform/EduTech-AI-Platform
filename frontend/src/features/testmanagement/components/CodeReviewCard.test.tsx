import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CodeReviewCard } from "@/features/testmanagement/components/CodeReviewCard";
import type {
  AttemptGradingItemDTO,
  CodeReviewDTO,
  CodeReviewTestDTO,
} from "@/features/testmanagement/types/attemptGrading";

const SUBMITTED =
  "public class Main { public static void main(String[] a) { } }";

function test(overrides: Partial<CodeReviewTestDTO> = {}): CodeReviewTestDTO {
  return {
    testCaseId: "t-1",
    kind: "SAMPLE",
    position: 1,
    verdict: "PASSED",
    worth: 0.2,
    earned: 0.2,
    elapsedMillis: 310,
    input: "7 6",
    expectedOutput: "42",
    ...overrides,
  };
}

const hidden = test({
  testCaseId: "t-2",
  kind: "HIDDEN",
  position: 1,
  verdict: "WRONG_ANSWER",
  worth: 0.8,
  earned: 0,
  elapsedMillis: 250,
  input: "-3 9",
  expectedOutput: "-27",
  actualOutput: "27",
});

function item(
  code: CodeReviewDTO | null,
  overrides: Partial<AttemptGradingItemDTO> = {},
) {
  return {
    assessmentQuestionId: "q-1",
    orderIndex: 1,
    type: "CODING",
    prompt: "Multiply",
    points: 1,
    status: "AUTO_GRADED",
    awarded: 0.2,
    answerText: SUBMITTED,
    choices: [],
    manualVersion: 0,
    code,
    ...overrides,
  } as AttemptGradingItemDTO;
}

const completed: CodeReviewDTO = {
  language: "JAVA",
  state: "COMPLETED",
  tests: [test(), hidden],
};

describe("CodeReviewCard", () => {
  it("shows the submitted code read-only with its language", () => {
    const { container } = render(<CodeReviewCard item={item(completed)} />);

    const editor = screen.getByRole("textbox", { name: "Submitted code" });
    expect(editor.textContent).toContain("public class Main");
    expect(editor.getAttribute("contenteditable")).toBe("false");
    expect(container.textContent).toContain("Language: Java");
  });

  it("draws the code in dark text on its own white background and keeps the review editor compact", () => {
    render(<CodeReviewCard item={item(completed)} />);

    const rules = Array.from(document.querySelectorAll("style"))
      .map((style) => style.textContent ?? "")
      .join(" ");
    expect(rules).toContain("#1f2937");
    expect(rules).toContain("96px");
  });

  it("summarises the run and lists every test with its result, points and time", () => {
    render(<CodeReviewCard item={item(completed)} />);

    expect(screen.getByText("Passed 1 of 2 tests")).toBeTruthy();
    const rows = screen.getAllByRole("row");
    expect(rows).toHaveLength(3);
    const sample = within(rows[1]);
    expect(sample.getByText("Sample 1")).toBeTruthy();
    expect(sample.getByText("Passed")).toBeTruthy();
    expect(sample.getByText("0.20 / 0.20")).toBeTruthy();
    expect(sample.getByText("310 ms")).toBeTruthy();
    const second = within(rows[2]);
    expect(second.getByText("Hidden 1")).toBeTruthy();
    expect(second.getByText("Wrong answer")).toBeTruthy();
    expect(second.getByText("0.00 / 0.80")).toBeTruthy();
    expect(second.getByText("Hidden from the candidate")).toBeTruthy();
  });

  it("keeps the details of a test closed until the teacher opens it", () => {
    render(<CodeReviewCard item={item(completed)} />);
    expect(screen.queryByText("Expected output")).toBeNull();

    const toggle = screen.getByRole("button", { name: /Hidden 1/ });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);

    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Input")).toBeTruthy();
    expect(screen.getByText("-3 9")).toBeTruthy();
    expect(screen.getByText("Expected output")).toBeTruthy();
    expect(screen.getByText("-27")).toBeTruthy();
    expect(screen.getByText("Candidate output")).toBeTruthy();
    expect(screen.getByText("27")).toBeTruthy();

    fireEvent.click(toggle);
    expect(screen.queryByText("Expected output")).toBeNull();
  });

  it("shows the error output of a crash and an empty input as (empty)", () => {
    const crash = test({
      verdict: "RUNTIME_ERROR",
      earned: 0,
      input: "",
      expectedOutput: "8",
      errorMessage: "Exception in thread main: boom",
    });
    render(
      <CodeReviewCard
        item={item({ language: "JAVA", state: "COMPLETED", tests: [crash] })}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Sample 1/ }));

    expect(screen.getByText("Error output")).toBeTruthy();
    expect(screen.getByText("Exception in thread main: boom")).toBeTruthy();
    expect(screen.getByText("(empty)")).toBeTruthy();
    expect(screen.getByText("Runtime error")).toBeTruthy();
  });

  it("says so when the data of a test is no longer available", () => {
    const gone = test({
      kind: null,
      position: 0,
      input: null,
      expectedOutput: null,
    });
    render(
      <CodeReviewCard
        item={item({ language: "JAVA", state: "COMPLETED", tests: [gone] })}
      />,
    );

    expect(screen.getByRole("button", { name: /Test 1/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Test 1/ }));
    expect(
      screen.getByText("The test data is no longer available."),
    ).toBeTruthy();
  });

  it("shows the compiler message of a code that did not compile and no test table", () => {
    render(
      <CodeReviewCard
        item={item({
          language: "JAVA",
          state: "COMPILE_ERROR",
          compilerMessage:
            "/work/Main.java:1: error: illegal start of expression",
          tests: [],
        })}
      />,
    );

    expect(screen.getByText("The code did not compile")).toBeTruthy();
    expect(screen.getByText(/illegal start of expression/)).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("shows only the notice for a blank answer", () => {
    render(<CodeReviewCard item={item(null, { answerText: "" })} />);

    expect(screen.getByText("No code was submitted.")).toBeTruthy();
    expect(
      screen.queryByRole("textbox", { name: "Submitted code" }),
    ).toBeNull();
  });

  it("shows the code with a notice when the answer was not run", () => {
    render(
      <CodeReviewCard
        item={item(
          { language: null, state: "NOT_RUN", tests: [] },
          { status: "PENDING_MANUAL", awarded: null },
        )}
      />,
    );

    expect(
      screen.getByRole("textbox", { name: "Submitted code" }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "This answer was not run automatically, so a person grades it.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/^Language:/)).toBeNull();
  });

  it("shows the code with a notice when the grading service gave no details", () => {
    render(<CodeReviewCard item={item(null)} />);

    expect(
      screen.getByRole("textbox", { name: "Submitted code" }),
    ).toBeTruthy();
    expect(
      screen.getByText("Run details are not available for this answer."),
    ).toBeTruthy();
  });
});
