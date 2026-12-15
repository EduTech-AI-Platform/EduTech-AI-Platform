import { EditorView } from "@codemirror/view";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AttemptApi } from "@/features/testmanagement/api/attempt.api";
import type { CandidateAttemptMonitoringApi } from "@/features/testmanagement/api/attempt-monitoring.api";
import AttemptRunner from "@/features/testmanagement/components/AttemptRunner";
import type { AttemptDTO } from "@/features/testmanagement/types/attempt";

const STARTER = "public class Main {\n}\n";
const SOLUTION =
  "public class Main {\n    public static void main(String[] a) { System.out.println(42); }\n}\n";
const SAVED = "// saved earlier\n" + SOLUTION;
let fullscreen: Element | null;

beforeEach(() => {
  fullscreen = document.documentElement;
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
  Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => fullscreen });
  Object.defineProperty(document.documentElement, "requestFullscreen", { configurable: true, value: vi.fn(async () => {
    fullscreen = document.documentElement;
    document.dispatchEvent(new Event("fullscreenchange"));
  }) });
  Object.defineProperty(document, "exitFullscreen", { configurable: true, value: vi.fn(async () => {
    fullscreen = null;
    document.dispatchEvent(new Event("fullscreenchange"));
  }) });
});

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function codingAttempt(savedCode: string | null = null): AttemptDTO {
  return {
    id: "attempt-1",
    assessmentId: "assessment-1",
    assessmentTitle: "Java coding",
    attemptNumber: 1,
    status: "IN_PROGRESS",
    startedAt: "2026-11-01T10:00:00Z",
    deadlineAt: "2026-11-01T11:00:00Z",
    remainingSeconds: 3600,
    questions: [
      {
        id: "code-1",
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
          templates: [{ language: "JAVA", starterCode: STARTER }],
          samples: [{ input: "7 6", expectedOutput: "42" }],
        },
      },
    ],
    answers: savedCode
      ? [
          {
            questionId: "code-1",
            selectedOptionIds: [],
            text: savedCode,
            language: "JAVA",
          },
        ]
      : [],
  };
}

function fakeApi(attempt: AttemptDTO): AttemptApi {
  return {
    start: vi.fn().mockResolvedValue(attempt),
    prepare: vi.fn().mockResolvedValue(attempt),
    begin: vi.fn().mockResolvedValue(attempt),
    getFaceVerificationSettings: vi.fn().mockResolvedValue({ required: false, cameraRequired: false, fullscreenRequired: false, intervalSeconds: 5 }),
    getFaceReference: vi.fn(),
    registerFaceReference: vi.fn(),
    runCode: vi.fn(),
    save: vi.fn(),
    submit: vi
      .fn()
      .mockResolvedValue({
        ...attempt,
        status: "SUBMITTED",
        submittedAt: "2026-11-01T10:30:00Z",
      }),
  };
}

const monitoringApi: CandidateAttemptMonitoringApi = {
  startMonitoring: vi.fn(async (attemptId, request) => ({
    monitoringId: "monitoring-test", attemptId, configId: "config-test", appliedConfigVersion: 1,
    status: "ACTIVE" as const, noticeDisplayedAt: request.noticeDisplayedAt, startedAt: request.noticeDisplayedAt,
    copyPastePreventionEnabled: false,
  })),
  getCandidateStatus: vi.fn(),
  rejoin: vi.fn(),
  postActivityEvent: vi.fn(),
};

function openExam(api: AttemptApi) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <AttemptRunner assessmentId="assessment-1" api={api} monitoringApi={monitoringApi} autoStart />
    </QueryClientProvider>,
  );
}

function editorOf(container: HTMLElement): EditorView {
  const element = container.querySelector<HTMLElement>(".cm-editor");
  const view = element ? EditorView.findFromDOM(element) : null;
  if (!view) throw new Error("The code editor is not on the page");
  return view;
}

async function submitExam() {
  fireEvent.click(screen.getAllByRole("button", { name: "Submit" })[0]);
  const confirm = await screen.findAllByRole("button", { name: "Submit" });
  fireEvent.click(confirm[confirm.length - 1]);
}

describe("taking a coding exam", () => {
  it("opens the editor with the starter code and counts nothing as answered yet", async () => {
    const { container } = openExam(fakeApi(codingAttempt()));

    await screen.findByText("Example 1");

    expect(editorOf(container).state.doc.toString()).toBe(STARTER);
    expect(screen.getByText("Progress: 0/1 questions")).toBeInTheDocument();
  });

  it("sends the typed code with its language when the exam is submitted", async () => {
    const api = fakeApi(codingAttempt());
    const { container } = openExam(api);
    await screen.findByText("Example 1");

    act(() => {
      editorOf(container).dispatch({
        changes: { from: 0, to: STARTER.length, insert: SOLUTION },
      });
    });
    await submitExam();

    await waitFor(() => expect(api.submit).toHaveBeenCalledTimes(1));
    expect(api.submit).toHaveBeenCalledWith("attempt-1", [
      {
        questionId: "code-1",
        selectedOptionIds: [],
        text: SOLUTION,
        language: "JAVA",
      },
    ], { warningCount: 0, totalAwayMillis: 0 });
  });

  it("sends no answer when the code was never changed", async () => {
    const api = fakeApi(codingAttempt());
    openExam(api);
    await screen.findByText("Example 1");

    await submitExam();

    await waitFor(() => expect(api.submit).toHaveBeenCalledTimes(1));
    expect(api.submit).toHaveBeenCalledWith("attempt-1", [], { warningCount: 0, totalAwayMillis: 0 });
  });

  it("shows the code that was saved on the server when the exam is opened again", async () => {
    const { container } = openExam(fakeApi(codingAttempt(SAVED)));

    await screen.findByText("Example 1");

    expect(editorOf(container).state.doc.toString()).toBe(SAVED);
    expect(screen.getByText("Progress: 1/1 questions")).toBeInTheDocument();
  });

  it("brings back the draft kept on this device after a reload", async () => {
    const first = openExam(fakeApi(codingAttempt()));
    await screen.findByText("Example 1");
    act(() => {
      editorOf(first.container).dispatch({
        changes: { from: 0, to: STARTER.length, insert: SOLUTION },
      });
    });
    first.unmount();

    const second = openExam(fakeApi(codingAttempt()));
    await screen.findByText("Example 1");

    expect(editorOf(second.container).state.doc.toString()).toBe(SOLUTION);
  });
});

describe("running code during the exam", () => {
  it("runs the typed code through the api with the attempt, the question and the language", async () => {
    const api = fakeApi(codingAttempt());
    vi.mocked(api.runCode).mockResolvedValue({
      state: "COMPLETED",
      samples: [{ position: 1, verdict: "PASSED", elapsedMillis: 100 }],
      custom: null,
    });
    const { container } = openExam(api);
    await screen.findByText("Example 1");
    act(() => {
      editorOf(container).dispatch({
        changes: { from: 0, to: STARTER.length, insert: SOLUTION },
      });
    });

    fireEvent.click(screen.getByRole("button", { name: "Run" }));

    expect(await screen.findByText("Passed 1 of 1 examples")).toBeInTheDocument();
    expect(api.runCode).toHaveBeenCalledWith("attempt-1", "code-1", {
      language: "JAVA",
      code: SOLUTION,
      customInput: null,
    });
    expect(api.submit).not.toHaveBeenCalled();
  });
});
