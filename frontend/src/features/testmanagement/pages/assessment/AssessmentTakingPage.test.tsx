import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { MonitoringConfigResponse } from "../../types/monitoring_config";
import AssessmentTakingPage from "./AssessmentTakingPage";

const fixture = vi.hoisted(() => ({
  assessment: { id: "exam", title: "Preview exam", durationMinutes: 30, status: "DRAFT", versionNumber: 1,
    type: "QUIZ", contentTypes: ["QUIZ"], banks: [] },
  getAll: vi.fn(),
}));
vi.mock("../../hooks/useAssessment", () => ({ useAssessment: () => ({ data: fixture.assessment }) }));
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({ hasPermission: () => false }) }));
vi.mock("../../api/monitoring-config.api", () => ({ monitoringConfigApi: { getAll: fixture.getAll } }));
vi.mock("../../components/exam/FaceFocusMonitor", () => ({
  FaceFocusMonitor: ({ onAnomalyDetected }: { onAnomalyDetected: (event: unknown) => Promise<void> }) => (
    <button onClick={() => void onAnomalyDetected({ eventKey: "face-preview", anomalyType: "MULTIPLE_FACES" })}>Detect face anomaly</button>
  ),
}));
vi.mock("../../components/exam/CopyPasteViolationGuard", () => ({
  CopyPasteViolationGuard: ({ enabled, onViolation }: { enabled: boolean; onViolation: (event: unknown) => Promise<void> }) => enabled
    ? <button onClick={() => void onViolation({ eventKey: "copy-preview", eventType: "COPY" })}>Detect copy</button> : null,
}));
vi.mock("../../components/exam/ScreenExitWarning", () => ({
  ScreenExitWarning: ({ pauseNoticeVisible }: { pauseNoticeVisible: boolean }) => pauseNoticeVisible ? <p>Preview threshold pause</p> : null,
}));
vi.mock("./AssessmentExternalSubmissionPage", () => ({ AssessmentExternalSubmissionPage: () => <p>External submission</p> }));

let mediaDevices: PropertyDescriptor | undefined;
beforeEach(() => {
  fixture.assessment.contentTypes = ["QUIZ"];
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false })));
  Element.prototype.scrollIntoView = vi.fn();
  const config = {
    id: "config", assessmentId: "exam", isActive: true, enabled: true, reviewEnabled: true,
    reviewTimeLimitMinutes: 30, pauseAtLevel: "MEDIUM",
    totalViolationLevelThresholds: { LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 5 },
    rules: ["COPY_PASTE", "MULTIPLE_FACES"].map((anomalyType) => ({ anomalyType, enabled: true, isActive: true, parameters: {} })),
  } as MonitoringConfigResponse;
  fixture.getAll.mockResolvedValue({ content: [config] });
  mediaDevices = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
  const track = { readyState: "live", stop: vi.fn() };
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: {
    getUserMedia: vi.fn(async () => ({ getVideoTracks: () => [track], getTracks: () => [track] })),
  } });
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  if (mediaDevices) Object.defineProperty(navigator, "mediaDevices", mediaDevices);
  else Reflect.deleteProperty(navigator, "mediaDevices");
});

it.each(["QUIZ", "FILE_UPLOAD"])("applies mixed detector thresholds in the %s preview without server event writes", async (contentType) => {
  fixture.assessment.contentTypes = [contentType];
  await act(async () => {
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/preview/exam"]}><Routes><Route path="/preview/:id" element={<AssessmentTakingPage />} /></Routes></MemoryRouter>
    </QueryClientProvider>);
  });
  fireEvent.click(await screen.findByRole("button", { name: "Test Anti-Cheat" }));
  await screen.findByRole("button", { name: "Detect face anomaly" });
  fireEvent.click(screen.getByRole("button", { name: "Detect copy" }));
  expect(screen.queryByText("Preview threshold pause")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Detect face anomaly" }));
  expect(await screen.findByText("Preview threshold pause")).toBeInTheDocument();
  expect(fixture.getAll).toHaveBeenCalled();
  // Only the configuration read is exposed by the mocked API. Event writes
  // would fail this integration test rather than silently passing a stub.
});
