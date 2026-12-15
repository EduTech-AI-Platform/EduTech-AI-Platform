import { EditorView } from "@codemirror/view";
import { AxiosError, type AxiosResponse } from "axios";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  CodeRunProvider,
  type RunCode,
} from "@/features/testmanagement/components/exam/CodeRunContext";
import { CodingTask } from "@/features/testmanagement/components/exam/CodingTask";
import type {
  AttemptCodeRunDTO,
  AttemptQuestionDTO,
} from "@/features/testmanagement/types/attempt";

const STARTER = "public class Main {\n}\n";

function question(withTemplate = true): AttemptQuestionDTO {
  return {
    id: "code-1",
    orderIndex: 0,
    type: "CODING",
    content: "Multiply two numbers",
    points: 10,
    coding: {
      inputDescription: "Two integers on one line",
      outputDescription: "Their product",
      constraints: "Both fit in an int",
      timeLimitMs: 1500,
      memoryLimitMb: 128,
      templates: withTemplate
        ? [{ language: "JAVA", starterCode: STARTER }]
        : [],
      samples: [
        { input: "7 6", expectedOutput: "42" },
        { input: "-3 9", expectedOutput: "-27" },
      ],
    },
  };
}

function editorOf(container: HTMLElement): EditorView {
  const element = container.querySelector<HTMLElement>(".cm-editor");
  const view = element ? EditorView.findFromDOM(element) : null;
  if (!view) throw new Error("The code editor is not on the page");
  return view;
}

describe("CodingTask", () => {
  it("shows the statement parts, the examples and the limits", () => {
    render(
      <CodingTask
        question={question()}
        code={STARTER}
        locked={false}
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByText("Two integers on one line")).toBeInTheDocument();
    expect(screen.getByText("Their product")).toBeInTheDocument();
    expect(screen.getByText("Both fit in an int")).toBeInTheDocument();
    expect(screen.getByText("Example 1")).toBeInTheDocument();
    expect(screen.getByText("Example 2")).toBeInTheDocument();
    expect(screen.getByText("-27")).toBeInTheDocument();
    expect(screen.getByText("Java")).toBeInTheDocument();
    expect(
      screen.getByText("Time limit 1.5 s · Memory limit 128 MB"),
    ).toBeInTheDocument();
  });

  it("opens the editor with the code it is given", () => {
    const { container } = render(
      <CodingTask
        question={question()}
        code={STARTER}
        locked={false}
        onChange={vi.fn()}
      />,
    );

    expect(editorOf(container).state.doc.toString()).toBe(STARTER);
  });

  it("reports what the candidate types", () => {
    const onChange = vi.fn();
    const { container } = render(
      <CodingTask
        question={question()}
        code={STARTER}
        locked={false}
        onChange={onChange}
      />,
    );

    act(() => {
      editorOf(container).dispatch({
        changes: { from: 0, insert: "// mine\n" },
      });
    });

    expect(onChange).toHaveBeenCalledWith("// mine\n" + STARTER);
  });

  it("shows new code that arrives from outside", () => {
    const { container, rerender } = render(
      <CodingTask
        question={question()}
        code={STARTER}
        locked={false}
        onChange={vi.fn()}
      />,
    );

    rerender(
      <CodingTask
        question={question()}
        code="restored draft"
        locked={false}
        onChange={vi.fn()}
      />,
    );

    expect(editorOf(container).state.doc.toString()).toBe("restored draft");
  });

  it("does not let the candidate type while the answers are being sent", () => {
    const { container } = render(
      <CodingTask
        question={question()}
        code={STARTER}
        locked
        onChange={vi.fn()}
      />,
    );

    expect(
      container.querySelector(".cm-content")?.getAttribute("contenteditable"),
    ).toBe("false");
  });

  it("lets the candidate type again after an unlock", () => {
    const { container, rerender } = render(
      <CodingTask
        question={question()}
        code={STARTER}
        locked
        onChange={vi.fn()}
      />,
    );

    rerender(
      <CodingTask
        question={question()}
        code={STARTER}
        locked={false}
        onChange={vi.fn()}
      />,
    );

    expect(
      container.querySelector(".cm-content")?.getAttribute("contenteditable"),
    ).toBe("true");
  });

  it("explains that a question without a language cannot be answered", () => {
    const { container } = render(
      <CodingTask
        question={question(false)}
        code=""
        locked={false}
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByText(/no language available/)).toBeInTheDocument();
    expect(container.querySelector(".cm-editor")).toBeNull();
  });
});

describe("running the code", () => {
  const passingRun: AttemptCodeRunDTO = {
    state: "COMPLETED",
    samples: [
      { position: 1, verdict: "PASSED", elapsedMillis: 120 },
      { position: 2, verdict: "PASSED", elapsedMillis: 90 },
    ],
    custom: null,
  };

  function withRunner(
    run: RunCode,
    props: Partial<ComponentProps<typeof CodingTask>> = {},
  ) {
    return render(
      <CodeRunProvider run={run}>
        <CodingTask
          question={question()}
          code={STARTER}
          locked={false}
          onChange={vi.fn()}
          {...props}
        />
      </CodeRunProvider>,
    );
  }

  function runButton() {
    return screen.getByRole("button", { name: /^Run/ });
  }

  function refusal(status: number, message: string): AxiosError {
    const response = {
      status,
      statusText: "",
      headers: {},
      config: {},
      data: { message },
    } as AxiosResponse;
    return new AxiosError(
      "failed",
      AxiosError.ERR_BAD_RESPONSE,
      undefined,
      undefined,
      response,
    );
  }

  it("offers no Run button where the page gives no way to run code", () => {
    render(
      <CodingTask
        question={question()}
        code={STARTER}
        locked={false}
        onChange={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: /^Run/ })).toBeNull();
  });

  it("runs the current code in its language and shows the examples", async () => {
    const run = vi.fn().mockResolvedValue(passingRun);
    withRunner(run);

    fireEvent.click(runButton());

    expect(
      await screen.findByText("Passed 2 of 2 examples"),
    ).toBeInTheDocument();
    expect(run).toHaveBeenCalledWith("code-1", {
      language: "JAVA",
      code: STARTER,
      customInput: null,
    });
  });

  it("also sends the candidate's own input once they ask for it", async () => {
    const run = vi.fn().mockResolvedValue({
      ...passingRun,
      custom: { verdict: "PASSED", elapsedMillis: 50, output: "12" },
    });
    withRunner(run);

    fireEvent.click(screen.getByLabelText("Test with my own input"));
    fireEvent.change(screen.getByLabelText("Custom input"), {
      target: { value: "3 4" },
    });
    fireEvent.click(runButton());

    expect(await screen.findByText("Finished · 50 ms")).toBeInTheDocument();
    expect(run).toHaveBeenCalledWith("code-1", {
      language: "JAVA",
      code: STARTER,
      customInput: "3 4",
    });
  });

  it("does not send the custom input again after the candidate turns it off", async () => {
    const run = vi.fn().mockResolvedValue(passingRun);
    withRunner(run);
    fireEvent.click(screen.getByLabelText("Test with my own input"));
    fireEvent.change(screen.getByLabelText("Custom input"), {
      target: { value: "3 4" },
    });
    fireEvent.click(screen.getByLabelText("Test with my own input"));

    fireEvent.click(runButton());

    await waitFor(() => expect(run).toHaveBeenCalledTimes(1));
    expect(run.mock.calls[0][1].customInput).toBeNull();
  });

  it("does not start a second run while one is in progress", async () => {
    let finish: (value: AttemptCodeRunDTO) => void = () => {};
    const run = vi.fn(
      () => new Promise<AttemptCodeRunDTO>((resolve) => (finish = resolve)),
    );
    withRunner(run);

    fireEvent.click(runButton());
    const running = await screen.findByRole("button", { name: "Running..." });
    fireEvent.click(running);

    expect(running).toBeDisabled();
    expect(run).toHaveBeenCalledTimes(1);

    await act(async () => finish(passingRun));

    expect(
      await screen.findByText("Passed 2 of 2 examples"),
    ).toBeInTheDocument();
    expect(runButton()).toBeEnabled();
  });

  it("cannot run while the answers are being sent or when there is no code", () => {
    const run = vi.fn();
    const { unmount } = withRunner(run, { locked: true });
    expect(runButton()).toBeDisabled();
    unmount();

    withRunner(run, { code: "   " });
    expect(runButton()).toBeDisabled();
    expect(run).not.toHaveBeenCalled();
  });

  it("shows the refusal of the server and lets the candidate try again", async () => {
    const run = vi
      .fn()
      .mockRejectedValueOnce(refusal(429, "Try again in 12 seconds."))
      .mockResolvedValue(passingRun);
    withRunner(run);

    fireEvent.click(runButton());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Try again in 12 seconds.",
    );
    expect(runButton()).toBeEnabled();

    fireEvent.click(runButton());

    expect(
      await screen.findByText("Passed 2 of 2 examples"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("tells the candidate the result is old once the code changes", async () => {
    const run = vi.fn().mockResolvedValue(passingRun);
    const { rerender } = withRunner(run);
    fireEvent.click(runButton());
    await screen.findByText("Passed 2 of 2 examples");

    rerender(
      <CodeRunProvider run={run}>
        <CodingTask
          question={question()}
          code={STARTER + "// edited"}
          locked={false}
          onChange={vi.fn()}
        />
      </CodeRunProvider>,
    );

    expect(
      screen.getByText("You changed your code after this run."),
    ).toBeInTheDocument();
  });
});
