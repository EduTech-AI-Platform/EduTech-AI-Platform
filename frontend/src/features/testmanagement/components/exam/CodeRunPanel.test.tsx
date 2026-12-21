import { render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it } from "vitest";
import { CodeRunPanel } from "@/features/testmanagement/components/exam/CodeRunPanel";
import type { AttemptCodeRunDTO } from "@/features/testmanagement/types/attempt";

const SAMPLES = [
  { input: "7 6", expectedOutput: "42" },
  { input: "1 1", expectedOutput: "1" },
];

function panel(props: Partial<ComponentProps<typeof CodeRunPanel>> = {}) {
  return render(
    <CodeRunPanel
      result={null}
      samples={SAMPLES}
      running={false}
      error={null}
      stale={false}
      {...props}
    />,
  );
}

function completed(
  overrides: Partial<AttemptCodeRunDTO> = {},
): AttemptCodeRunDTO {
  return {
    state: "COMPLETED",
    samples: [
      { position: 1, verdict: "PASSED", elapsedMillis: 120 },
      { position: 2, verdict: "PASSED", elapsedMillis: 90 },
    ],
    custom: null,
    ...overrides,
  };
}

describe("CodeRunPanel", () => {
  it("shows nothing before the first run", () => {
    const { container } = panel();

    expect(container.textContent).toBe("");
  });

  it("says the code is running", () => {
    panel({ running: true });

    expect(screen.getByRole("status")).toHaveTextContent(
      "Running your code...",
    );
  });

  it("shows why a run could not happen", () => {
    panel({ error: "Attempt time is over" });

    expect(screen.getByRole("alert")).toHaveTextContent("Attempt time is over");
  });

  it("shows the compiler message and no examples when the code does not compile", () => {
    panel({
      result: {
        state: "COMPILE_ERROR",
        compilerMessage: "Main.java:1: error: illegal start of expression",
        samples: [],
      },
    });

    expect(screen.getByText("Your code did not compile")).toBeInTheDocument();
    expect(
      screen.getByText("Main.java:1: error: illegal start of expression"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Passed \d+ of/)).toBeNull();
  });

  it("summarises the examples and gives each its verdict and time", () => {
    panel({ result: completed() });

    expect(screen.getByText("Passed 2 of 2 examples")).toBeInTheDocument();
    expect(screen.getByText("Example 1")).toBeInTheDocument();
    expect(screen.getByText("Passed · 120 ms")).toBeInTheDocument();
    expect(screen.getByText("Passed · 90 ms")).toBeInTheDocument();
  });

  it("shows what was expected beside what the program printed for a wrong answer", () => {
    panel({
      result: completed({
        samples: [
          { position: 1, verdict: "PASSED", elapsedMillis: 120 },
          {
            position: 2,
            verdict: "WRONG_ANSWER",
            elapsedMillis: 30,
            actualOutput: "0",
          },
        ],
      }),
    });

    expect(screen.getByText("Passed 1 of 2 examples")).toBeInTheDocument();
    expect(screen.getByText("Wrong answer · 30 ms")).toBeInTheDocument();
    expect(screen.getByText("Expected")).toBeInTheDocument();
    expect(screen.getByText("Your output")).toBeInTheDocument();
    expect(screen.getByText("0")).toBeInTheDocument();
  });

  it("says there was no output when a wrong answer printed nothing", () => {
    panel({
      result: completed({
        samples: [{ position: 1, verdict: "WRONG_ANSWER", elapsedMillis: 30 }],
      }),
    });

    expect(screen.getByText("(no output)")).toBeInTheDocument();
  });

  it("shows the error of a program that crashed or ran out of time", () => {
    panel({
      result: completed({
        samples: [
          {
            position: 1,
            verdict: "RUNTIME_ERROR",
            elapsedMillis: 40,
            errorMessage: "Exception in thread main",
          },
          { position: 2, verdict: "TIME_LIMIT_EXCEEDED", elapsedMillis: 2500 },
        ],
      }),
    });

    expect(screen.getByText("Runtime error · 40 ms")).toBeInTheDocument();
    expect(screen.getByText("Exception in thread main")).toBeInTheDocument();
    expect(
      screen.getByText("Time limit exceeded · 2500 ms"),
    ).toBeInTheDocument();
  });

  it("shows the output of the candidate's own input and calls a good run Finished", () => {
    panel({
      result: completed({
        samples: [],
        custom: { verdict: "PASSED", elapsedMillis: 80, output: "12" },
      }),
    });

    expect(screen.getByText("Your input")).toBeInTheDocument();
    expect(screen.getByText("Finished · 80 ms")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.queryByText(/Passed \d+ of/)).toBeNull();
  });

  it("keeps the output of a custom run that crashed and shows its error", () => {
    panel({
      result: completed({
        samples: [],
        custom: {
          verdict: "RUNTIME_ERROR",
          elapsedMillis: 60,
          output: "before",
          errorMessage: "boom",
        },
      }),
    });

    expect(screen.getByText("Runtime error · 60 ms")).toBeInTheDocument();
    expect(screen.getByText("before")).toBeInTheDocument();
    expect(screen.getByText("boom")).toBeInTheDocument();
  });

  it("says no output when the custom run printed nothing", () => {
    panel({
      result: completed({
        samples: [],
        custom: { verdict: "PASSED", elapsedMillis: 10, output: "" },
      }),
    });

    expect(screen.getByText("(no output)")).toBeInTheDocument();
  });

  it("warns that the result is old only when the code changed and nothing is running", () => {
    const { rerender } = panel({ result: completed(), stale: true });

    expect(
      screen.getByText("You changed your code after this run."),
    ).toBeInTheDocument();

    rerender(
      <CodeRunPanel
        result={completed()}
        samples={SAMPLES}
        running
        error={null}
        stale
      />,
    );

    expect(
      screen.queryByText("You changed your code after this run."),
    ).toBeNull();
  });
});
