import { StrictMode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { FaceFocusMonitor } from "./FaceFocusMonitor";

vi.mock("@mediapipe/tasks-vision", () => ({
  FilesetResolver: { forVisionTasks: vi.fn().mockResolvedValue({}) },
  FaceLandmarker: { createFromOptions: vi.fn().mockResolvedValue({ close: vi.fn(), detectForVideo: vi.fn() }) },
}));

afterEach(() => vi.restoreAllMocks());

it("ignores the abandoned Strict Mode camera start and plays the shared stream once", async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  const stop = vi.fn();
  const track = { readyState: "live", stop };
  const stream = { getVideoTracks: () => [track], getTracks: () => [track] } as unknown as MediaStream;
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: vi.fn() } });
  const view = render(<StrictMode><FaceFocusMonitor enabledAnomalies={["FACE_MISSING"]} cameraStream={stream} sharedCamera /></StrictMode>);
  await waitFor(() => expect(play).toHaveBeenCalledTimes(1), { timeout: 8000 });
  await waitFor(() => expect(screen.getByText("On-device")).toBeInTheDocument());
  expect(play).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(/camera needs attention/i)).not.toBeInTheDocument();
  view.unmount();
  expect(stop).not.toHaveBeenCalled();
}, 15000);
