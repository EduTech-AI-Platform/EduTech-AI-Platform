import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AttemptApi } from "../api/attempt.api";
import type { CandidateAttemptMonitoringApi } from "../api/attempt-monitoring.api";
import type { CopyPasteViolation } from "./exam/CopyPasteViolationGuard";
import type { AttemptDTO } from "../types/attempt";
import AttemptRunner from "./AttemptRunner";
import { MemoryRouter } from "react-router-dom";

vi.mock("./exam/ExamScreen", () => ({ ExamScreen: ({ onSubmit, requireFullscreen, copyPasteProtectionEnabled, onCopyPasteViolation, monitoringPaused, onPauseNoticeDismissed }: {
  onSubmit: () => void;
  requireFullscreen: boolean;
  copyPasteProtectionEnabled?: boolean;
  onCopyPasteViolation?: (violation: CopyPasteViolation) => Promise<void>;
  monitoringPaused?: boolean;
  onPauseNoticeDismissed?: () => void;
}) =>
  <div data-require-fullscreen={String(requireFullscreen)}>
    Exam questions
    <button onClick={onSubmit}>Submit exam</button>
    {copyPasteProtectionEnabled && <button onClick={() => void onCopyPasteViolation?.({
      eventKey: "copy-event", eventType: "COPY", occurredAt: new Date().toISOString(),
    })}>Copy exam content</button>}
    {monitoringPaused && <button onClick={onPauseNoticeDismissed}>Acknowledge pause</button>}
  </div> }));
vi.mock("./exam/FaceVerification", () => ({
  FaceVerificationEnrollment: ({ onRegister }: { onRegister: (embedding: number[], modelVersion: string) => Promise<void> }) => (
    <div data-testid="face-enrollment">
      <button onClick={() => void onRegister([0.1], "test-model")}>Register face</button>
    </div>
  ),
}));
vi.mock("../hooks/useForcedLightTheme", () => ({ useForcedLightTheme: () => {} }));

let fullscreen: Element | null;
let now: number;
let mediaDevicesDescriptor: PropertyDescriptor | undefined;
let data: AttemptDTO & { requireFullscreen: boolean };
let api: AttemptApi;
const monitoringApi: CandidateAttemptMonitoringApi = {
  startMonitoring: vi.fn(async (attemptId, request) => ({
    monitoringId: "monitoring-test", attemptId, configId: "config-test", appliedConfigVersion: 1,
    status: "ACTIVE" as const, noticeDisplayedAt: request.noticeDisplayedAt, startedAt: request.noticeDisplayedAt,
    copyPastePreventionEnabled: false,
  })),
  getCandidateStatus: vi.fn(),
  rejoin: vi.fn(),
  postActivityEvent: vi.fn(async (_monitoringId, request) => ({
    eventId: "event-test", eventKey: request.eventKey, duplicate: false, signals: [],
    riskEvaluation: { rules: [], overallLevel: null, totalViolations: 0, pauseAtLevel: null,
      thresholdReached: false, newThresholdCrossed: false, recommendedAction: null, evidenceIds: [] },
    monitoringDecision: null,
  })),
};

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  mediaDevicesDescriptor = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
  fullscreen = null;
  localStorage.clear();
  vi.clearAllMocks();
  now = new Date("2026-11-01T09:00:00Z").getTime();
  vi.spyOn(Date, "now").mockImplementation(() => now);
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
  Object.defineProperty(document, "fullscreenEnabled", { configurable: true, value: true });
  Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => fullscreen });
  Object.defineProperty(document.documentElement, "requestFullscreen", { configurable: true, value: vi.fn(async () => {
    fullscreen = document.documentElement;
    document.dispatchEvent(new Event("fullscreenchange"));
  }) });
  Object.defineProperty(document, "exitFullscreen", { configurable: true, value: vi.fn(async () => {
    fullscreen = null; document.dispatchEvent(new Event("fullscreenchange"));
  }) });
  data = { id: "attempt", assessmentId: "exam", assessmentTitle: "Exam", attemptNumber: 1, status: "IN_PROGRESS",
    startedAt: new Date(now).toISOString(), deadlineAt: new Date(now + 60000).toISOString(), remainingSeconds: 60,
    questions: [], answers: [], requireFullscreen: false, faceVerificationRequired: false,
    windowProctoring: { warningCount: 0, totalAwayMillis: 0 } };
  api = { start: vi.fn(async () => data), prepare: vi.fn(async () => data), begin: vi.fn(async () => data),
    getFaceVerificationSettings: vi.fn(async () => ({ required: false, cameraRequired: false, fullscreenRequired: false, intervalSeconds: 5 })),
    getFaceReference: vi.fn(async () => ({ attemptId: data.id, embedding: [], modelVersion: "test", capturedAt: new Date(now).toISOString() })),
    registerFaceReference: vi.fn(async () => ({ attemptId: data.id, embedding: [], modelVersion: "test", capturedAt: new Date(now).toISOString() })),
    runCode: vi.fn(),
    save: vi.fn(async () => ({ savedAt: "", remainingSeconds: 60, answeredCount: 0 })),
    submit: vi.fn(async (_id, _answers, windowProctoring) => ({ ...data, status: "SUBMITTED",
      submittedAt: new Date(now).toISOString(), windowProctoring })) };
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  if (mediaDevicesDescriptor) Object.defineProperty(navigator, "mediaDevices", mediaDevicesDescriptor);
  else Reflect.deleteProperty(navigator, "mediaDevices");
});

function show(autoStart = false, reportBasePath = "/attempts") {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
    <MemoryRouter><AttemptRunner assessmentId="exam" api={api} monitoringApi={monitoringApi} autoStart={autoStart} reportBasePath={reportBasePath} /></MemoryRouter>
  </QueryClientProvider>);
}

it("ignores Monitoring fullscreen settings when the policy does not require fullscreen", async () => {
  vi.mocked(api.getFaceVerificationSettings).mockResolvedValue({
    required: false, cameraRequired: false, fullscreenRequired: true, intervalSeconds: 5,
  });
  show();
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByText("Exam questions");
  expect(api.start).toHaveBeenCalledOnce();
  expect(document.documentElement.requestFullscreen).not.toHaveBeenCalled();
});

it("uses the policy fullscreen gate and saves departure totals on submission", async () => {
  data.requireFullscreen = true;
  show(true);
  await screen.findByRole("heading", { name: "Fullscreen required" });
  expect(api.start).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "Enter fullscreen" }));
  await screen.findByText("Exam questions");
  expect(api.start).toHaveBeenCalledOnce();
  expect(document.documentElement.requestFullscreen).toHaveBeenCalledOnce();
  act(() => { window.dispatchEvent(new Event("blur")); });
  act(() => { now += 10000; window.dispatchEvent(new Event("focus")); });
  expect(screen.getByRole("alertdialog", { name: "Warning" })).toHaveTextContent("A window warning has been recorded");
  fireEvent.click(screen.getByRole("button", { name: "Continue exam" }));
  fireEvent.click(screen.getByRole("button", { name: "Submit exam" }));
  await screen.findByRole("heading", { name: "Submitted" });
  expect(api.submit).toHaveBeenCalledWith("attempt", [], { warningCount: 1, totalAwayMillis: 10000 });
  expect(monitoringApi.postActivityEvent).toHaveBeenCalledOnce();
  expect(screen.queryByText("0m 10s")).not.toBeInTheDocument();
});

it("requires face enrollment before reopening an in-progress attempt missing its reference", async () => {
  const activeAttempt = { ...data, faceVerificationRequired: true };
  vi.mocked(api.prepare).mockResolvedValue(activeAttempt);
  vi.mocked(api.getFaceVerificationSettings).mockResolvedValue({
    required: true, cameraRequired: true, fullscreenRequired: false, intervalSeconds: 5,
  });
  vi.mocked(api.getFaceReference).mockRejectedValue({ response: { status: 404 } });
  const track = { readyState: "live", stop: vi.fn() };
  const stream = {
    getVideoTracks: () => [track],
    getTracks: () => [track],
  } as unknown as MediaStream;
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: vi.fn(async () => stream) },
  });

  show();
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));

  await screen.findByTestId("face-enrollment");
  expect(screen.queryByText("Exam questions")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Register face" }));
  await screen.findByText("Exam questions");
  expect(api.registerFaceReference).toHaveBeenCalledOnce();
});

it("uses one policy warning and one Monitoring event for a fullscreen exit", async () => {
  data.requireFullscreen = true;
  show(true);
  await screen.findByRole("heading", { name: "Fullscreen required" });
  fireEvent.click(screen.getByRole("button", { name: "Enter fullscreen" }));
  await screen.findByText("Exam questions");
  act(() => {
    fullscreen = null;
    document.dispatchEvent(new Event("fullscreenchange"));
  });
  act(() => { now += 4000; window.dispatchEvent(new Event("focus")); });
  expect(screen.getAllByRole("alertdialog", { name: "Warning" })).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Return to fullscreen" }));
  await screen.findByText("Exam questions");
  expect(api.start).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "Submit exam" }));
  await screen.findByRole("heading", { name: "Submitted" });
  expect(api.submit).toHaveBeenCalledWith("attempt", [], { warningCount: 1, totalAwayMillis: 4000 });
  expect(monitoringApi.postActivityEvent).toHaveBeenCalledOnce();
});

it("warns and records departures even when Anti-Cheat has no fullscreen rule", async () => {
  show(true);
  await screen.findByText("Exam questions");
  expect(document.documentElement.requestFullscreen).not.toHaveBeenCalled();
  act(() => { window.dispatchEvent(new Event("blur")); });
  act(() => { now += 5000; window.dispatchEvent(new Event("focus")); });
  const warning = screen.getByRole("alertdialog", { name: "Warning" });
  expect(warning).toHaveTextContent("You left the exam window");
  expect(warning).not.toHaveTextContent(/3 seconds|3s/);
  fireEvent.click(screen.getByRole("button", { name: "Continue exam" }));
  fireEvent.click(screen.getByRole("button", { name: "Submit exam" }));
  await screen.findByRole("heading", { name: "Submitted" });
  expect(api.submit).toHaveBeenCalledWith("attempt", [], { warningCount: 1, totalAwayMillis: 5000 });
  expect(screen.queryByRole("region", { name: "Window proctoring" })).not.toBeInTheDocument();
  expect(screen.queryByText("0m 5s")).not.toBeInTheDocument();
});

it("links a submitted Quiz to the guest report without displaying proctoring totals", async () => {
  data.reportAvailable = true;
  show(true, "/exam/attempts");
  await screen.findByText("Exam questions");
  fireEvent.click(screen.getByRole("button", { name: "Submit exam" }));
  expect(await screen.findByRole("link", { name: "View report →" })).toHaveAttribute("href", "/exam/attempts/attempt/report");
  expect(screen.queryByRole("region", { name: "Window proctoring" })).not.toBeInTheDocument();
});

it("does not offer a report for other assessment types", async () => {
  data.reportAvailable = false;
  show(true);
  await screen.findByText("Exam questions");
  fireEvent.click(screen.getByRole("button", { name: "Submit exam" }));
  await screen.findByRole("heading", { name: "Submitted" });
  expect(screen.queryByRole("link", { name: "View report →" })).not.toBeInTheDocument();
});

it("still submits at the deadline after guest auto-start", async () => {
  show(true);
  await screen.findByText("Exam questions");
  now += 61000;
  await waitFor(() => expect(api.submit).toHaveBeenCalled(), { timeout: 2500 });
  await screen.findByRole("heading", { name: "Submitted" });
  expect(api.submit).toHaveBeenCalledWith("attempt", [], { warningCount: 0, totalAwayMillis: 0 });
});

it("records a copy violation and switches to review when the Backend pauses the attempt", async () => {
  vi.mocked(api.getFaceVerificationSettings).mockResolvedValue({
    required: false,
    cameraRequired: false,
    fullscreenRequired: false,
    intervalSeconds: 5,
    monitoringEnabled: true,
    copyPastePreventionEnabled: true,
  });
  vi.mocked(monitoringApi.getCandidateStatus).mockResolvedValueOnce({
    monitoringId: "monitoring-test",
    attemptId: "attempt",
    status: "ACTIVE",
    resumeApproved: false,
    reviewDeadlineAt: null,
    violationType: null,
    incidentLevel: null,
    cancellationReason: null,
  }).mockResolvedValue({
    monitoringId: "monitoring-test",
    attemptId: "attempt",
    status: "PAUSED",
    resumeApproved: false,
    reviewDeadlineAt: null,
    violationType: "COPY_PASTE",
    incidentLevel: "HIGH",
    cancellationReason: null,
  });
  vi.mocked(monitoringApi.postActivityEvent).mockResolvedValue({
    eventId: "copy-event-id",
    eventKey: "copy-event",
    duplicate: false,
    signals: [{
      signalId: "signal-copy",
      anomalyType: "COPY_PASTE",
      currentLevel: "HIGH",
      reviewStatus: "PENDING_REVIEW",
      reason: "Configured total violation threshold reached",
    }],
    riskEvaluation: {
      rules: [],
      overallLevel: "HIGH",
      totalViolations: 3,
      pauseAtLevel: "HIGH",
      thresholdReached: true,
      newThresholdCrossed: true,
      recommendedAction: "PAUSE",
      evidenceIds: ["signal-copy"],
    },
    monitoringDecision: {
      id: "decision-pause",
      monitoringId: "monitoring-test",
      attemptId: "attempt",
      action: "PAUSE",
      requestId: "pause-request",
      actorId: null,
      reason: "Automatic pause at HIGH threshold",
      previousAttemptStatus: "IN_PROGRESS",
      newAttemptStatus: "PAUSED",
      decisionDetails: null,
      decidedAt: new Date(now).toISOString(),
    },
  });

  show();
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByText("Exam questions");
  await waitFor(() => expect(monitoringApi.getCandidateStatus).toHaveBeenCalled());
  fireEvent.click(screen.getByRole("button", { name: "Copy exam content" }));
  fireEvent.click(await screen.findByRole("button", { name: "Acknowledge pause" }));

  await screen.findByRole("heading", { name: "Exam paused" });
  expect(monitoringApi.postActivityEvent).toHaveBeenCalledWith("monitoring-test", expect.objectContaining({
    eventKey: "copy-event",
    eventType: "COPY",
    payload: { source: "clipboard", actionId: "copy-event" },
  }));
  expect(api.submit).not.toHaveBeenCalled();
});

it("restores a disqualified attempt after refresh instead of starting another attempt", async () => {
  const disqualifiedAttempt = { ...data, status: "SUBMITTED", submitReason: "DISQUALIFIED" as const };
  api.getAttempt = vi.fn().mockResolvedValue(disqualifiedAttempt);
  window.sessionStorage.setItem("lms.current-attempt.exam", "attempt");
  vi.mocked(monitoringApi.getCandidateStatus).mockResolvedValue({
    monitoringId: "monitoring-test",
    attemptId: "attempt",
    status: "FINISHED",
    resumeApproved: false,
    reviewDeadlineAt: null,
    violationType: "COPY_PASTE",
    incidentLevel: "CRITICAL",
    cancellationReason: "Attempt disqualified by teacher",
  });

  show();
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));

  await screen.findByRole("heading", { name: "Exam canceled" });
  expect(api.getAttempt).toHaveBeenCalledWith("attempt");
  expect(api.start).not.toHaveBeenCalled();
  await screen.findByText("Attempt disqualified by teacher");
});

it("shows the continue action when the Backend reports an approved resume", async () => {
  const pausedAttempt = { ...data, status: "PAUSED" };
  vi.mocked(api.start)
    .mockResolvedValueOnce(pausedAttempt)
    .mockResolvedValue({ ...data, status: "IN_PROGRESS" });
  vi.mocked(monitoringApi.startMonitoring).mockResolvedValueOnce({
    monitoringId: "monitoring-test",
    attemptId: "attempt",
    configId: "config-test",
    appliedConfigVersion: 1,
    status: "PAUSED",
    noticeDisplayedAt: new Date(now).toISOString(),
    startedAt: new Date(now).toISOString(),
    copyPastePreventionEnabled: false,
  }).mockResolvedValue({
    monitoringId: "monitoring-test",
    attemptId: "attempt",
    configId: "config-test",
    appliedConfigVersion: 1,
    status: "ACTIVE",
    noticeDisplayedAt: new Date(now).toISOString(),
    startedAt: new Date(now).toISOString(),
    copyPastePreventionEnabled: false,
  });
  vi.mocked(monitoringApi.getCandidateStatus).mockResolvedValue({
    monitoringId: "monitoring-test",
    attemptId: "attempt",
    status: "PAUSED",
    resumeApproved: true,
    reviewDeadlineAt: null,
    violationType: "COPY_PASTE",
    incidentLevel: "HIGH",
    cancellationReason: null,
  });
  vi.mocked(monitoringApi.rejoin).mockResolvedValue({
    monitoringId: "monitoring-test",
    attemptId: "attempt",
    status: "ACTIVE",
    resumeApproved: false,
    reviewDeadlineAt: null,
    violationType: "COPY_PASTE",
    incidentLevel: "HIGH",
    cancellationReason: null,
  });

  show();
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.click(await screen.findByRole("button", { name: "Continue Exam" }));

  await screen.findByText("Exam questions");
  expect(monitoringApi.rejoin).toHaveBeenCalledWith("attempt");
});

function showWithReturn(onReturn: () => void) {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
    <MemoryRouter><AttemptRunner assessmentId="exam" api={api} monitoringApi={monitoringApi} onReturn={onReturn} /></MemoryRouter>
  </QueryClientProvider>);
}

function signInStudent() {
  localStorage.setItem("token", "student-token");
  localStorage.setItem("email", "student@example.com");
  localStorage.setItem("permissions", JSON.stringify(["ASSESSMENT_TAKE"]));
}

it("offers a signed-in student a way back to the assessments before the exam starts", async () => {
  signInStudent();
  const onReturn = vi.fn();
  showWithReturn(onReturn);

  fireEvent.click(await screen.findByRole("button", { name: "Back to my assessments" }));

  expect(onReturn).toHaveBeenCalledOnce();
});

it("does not offer the way back to a guest because nothing in local storage identifies a student", async () => {
  showWithReturn(vi.fn());

  await screen.findByRole("heading", { name: "Start the exam" });
  expect(screen.queryByRole("button", { name: "Back to my assessments" })).not.toBeInTheDocument();
});

it("does not treat a signed-in account without the take permission as a student", async () => {
  localStorage.setItem("token", "teacher-token");
  localStorage.setItem("email", "teacher@example.com");
  localStorage.setItem("permissions", JSON.stringify(["ASSESSMENT_READ"]));
  showWithReturn(vi.fn());

  await screen.findByRole("heading", { name: "Start the exam" });
  expect(screen.queryByRole("button", { name: "Back to my assessments" })).not.toBeInTheDocument();
});


it("retries a departure with the same idempotency key without a second warning", async () => {
  vi.mocked(monitoringApi.postActivityEvent).mockRejectedValueOnce({ response: { status: 503 } });
  show(true);
  await screen.findByText("Exam questions");
  act(() => { window.dispatchEvent(new Event("blur")); });
  act(() => { now += 5000; window.dispatchEvent(new Event("focus")); });
  await waitFor(() => expect(monitoringApi.postActivityEvent).toHaveBeenCalledTimes(2));
  const calls = vi.mocked(monitoringApi.postActivityEvent).mock.calls;
  expect(calls[0]).toEqual(calls[1]);
  expect(calls[0][1].eventKey).toBe("window:attempt:1");
  expect(screen.getAllByRole("alertdialog", { name: "Warning" })).toHaveLength(1);
});

it("shows a monitoring failure when departure delivery is rejected", async () => {
  vi.mocked(monitoringApi.postActivityEvent).mockRejectedValueOnce({ response: { status: 403 } });
  show(true);
  await screen.findByText("Exam questions");
  act(() => { window.dispatchEvent(new Event("blur")); });
  act(() => { now += 5000; window.dispatchEvent(new Event("focus")); });
  expect(await screen.findByRole("alert")).toHaveTextContent("window violation could not be sent");
  expect(monitoringApi.postActivityEvent).toHaveBeenCalledOnce();
  expect(api.submit).not.toHaveBeenCalled();
});
