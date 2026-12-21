import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AttemptDTO } from "../types/attempt";
import { useAttemptFullscreen } from "./useAttemptFullscreen";

let attempt: AttemptDTO;
let fullscreen: Element | null;
let visibility: DocumentVisibilityState;
let focused: boolean;
let endsAt: number;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-01T09:00:30Z"));
  localStorage.clear();
  fullscreen = null;
  visibility = "visible";
  focused = true;
  Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => fullscreen });
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibility });
  vi.spyOn(document, "hasFocus").mockImplementation(() => focused);
  Object.defineProperty(document.documentElement, "requestFullscreen", { configurable: true, value: vi.fn(async () => {
    fullscreen = document.documentElement;
    document.dispatchEvent(new Event("fullscreenchange"));
  }) });
  Object.defineProperty(document, "exitFullscreen", { configurable: true, value: vi.fn(async () => {
    fullscreen = null;
    document.dispatchEvent(new Event("fullscreenchange"));
  }) });
  endsAt = Date.now() + 60000;
  attempt = { id: "attempt", assessmentId: "exam", assessmentTitle: "Exam", attemptNumber: 1,
    status: "IN_PROGRESS", startedAt: "2026-11-01T09:00:00Z", deadlineAt: new Date(endsAt).toISOString(),
    remainingSeconds: 60, questions: [], answers: [], requireFullscreen: true,
    windowProctoring: { warningCount: 0, totalAwayMillis: 0 } };
});

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });

const advance = (millis: number) => act(() => { vi.advanceTimersByTime(millis); });
function leave() {
  act(() => { focused = false; window.dispatchEvent(new Event("blur")); });
}
function back() {
  act(() => { focused = true; visibility = "visible"; document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("focus")); });
}
async function start() {
  const view = renderHook(() => useAttemptFullscreen(attempt, false, endsAt));
  await act(() => view.result.current.enterFullscreen());
  return view;
}

it("requires fullscreen before questions, without counting time waiting for initial permission", () => {
  const { result } = renderHook(() => useAttemptFullscreen(attempt, false, endsAt));
  expect(result.current.needsFullscreen).toBe(true);
  advance(10000);
  expect(result.current.stats).toEqual({ warningCount: 0, totalAwayMillis: 0 });
});

it("monitors tab departures without requiring fullscreen when the rule is absent", () => {
  attempt.requireFullscreen = false;
  const { result } = renderHook(() => useAttemptFullscreen(attempt, false, endsAt));
  advance(5000);
  expect(result.current.needsFullscreen).toBe(false);
  expect(result.current.stats.warningCount).toBe(0);
  leave(); advance(2999); back();
  expect(result.current.stats.warningCount).toBe(0);
  leave(); advance(5000); back();
  expect(result.current.warningOpen).toBe(true);
  expect(result.current.stats).toEqual({ warningCount: 1, totalAwayMillis: 5000 });
  leave(); advance(4000); back();
  expect(result.current.stats).toEqual({ warningCount: 2, totalAwayMillis: 9000 });
});

it("also tracks tab departures while the initial fullscreen permission gate is open", () => {
  const { result } = renderHook(() => useAttemptFullscreen(attempt, false, endsAt));
  leave(); advance(4000); back();
  expect(result.current.stats).toEqual({ warningCount: 1, totalAwayMillis: 4000 });
  expect(result.current.warningOpen).toBe(true);
  expect(result.current.needsFullscreen).toBe(true);
});

it("does not treat fullscreen exit alone as leaving an exam that does not require fullscreen", () => {
  attempt.requireFullscreen = false;
  fullscreen = document.documentElement;
  const { result } = renderHook(() => useAttemptFullscreen(attempt, false, endsAt));
  act(() => { fullscreen = null; document.dispatchEvent(new Event("fullscreenchange")); });
  advance(5000);
  expect(result.current.needsFullscreen).toBe(false);
  expect(result.current.stats.warningCount).toBe(0);
});

it("ignores episodes shorter than 3 seconds, including their duration", async () => {
  const { result } = await start();
  leave(); advance(2999); back();
  expect(result.current.stats).toEqual({ warningCount: 0, totalAwayMillis: 0 });
  expect(result.current.warningOpen).toBe(false);
});

it("warns exactly at 3 seconds and counts the whole episode only once", async () => {
  const { result } = await start();
  leave(); advance(3000);
  expect(result.current.warningOpen).toBe(true);
  expect(result.current.stats).toEqual({ warningCount: 1, totalAwayMillis: 3000 });
  act(() => result.current.dismissWarning());
  advance(7000); back();
  expect(result.current.stats).toEqual({ warningCount: 1, totalAwayMillis: 10000 });
  expect(result.current.warningOpen).toBe(false);
  leave(); advance(4000); back();
  expect(result.current.stats).toEqual({ warningCount: 2, totalAwayMillis: 14000 });
});

it("merges fullscreen exit, blur and hidden-tab events until all conditions recover", async () => {
  const { result } = await start();
  act(() => {
    fullscreen = null;
    document.dispatchEvent(new Event("fullscreenchange"));
    focused = false; window.dispatchEvent(new Event("blur"));
    visibility = "hidden"; document.dispatchEvent(new Event("visibilitychange"));
  });
  advance(4000); back(); advance(2000);
  expect(result.current.needsFullscreen).toBe(true);
  await act(() => result.current.enterFullscreen());
  expect(result.current.stats).toEqual({ warningCount: 1, totalAwayMillis: 6000 });
  expect(result.current.needsFullscreen).toBe(false);
});

it("starts the 3-second warning threshold at departure, independently of the display timer", async () => {
  const { result } = await start();
  advance(500); leave(); advance(2999);
  expect(result.current.stats.warningCount).toBe(0);
  advance(1);
  expect(result.current.stats).toEqual({ warningCount: 1, totalAwayMillis: 3000 });
});

it("uses elapsed timestamps when background timers have not run", async () => {
  const { result } = await start();
  leave();
  act(() => { vi.setSystemTime(Date.now() + 10000); });
  back();
  expect(result.current.stats).toEqual({ warningCount: 1, totalAwayMillis: 10000 });
});

it("restores an ongoing episode after refresh without duplicating its warning", async () => {
  const first = await start();
  leave(); advance(4000); first.unmount();
  advance(2000);
  fullscreen = null;
  const second = renderHook(() => useAttemptFullscreen(attempt, false, endsAt));
  expect(second.result.current.stats).toEqual({ warningCount: 1, totalAwayMillis: 6000 });
  back();
  await act(() => second.result.current.enterFullscreen());
  expect(second.result.current.stats).toEqual({ warningCount: 1, totalAwayMillis: 6000 });
});

it("keeps newer server totals when the browser has an older snapshot", async () => {
  const first = await start();
  leave(); advance(4000); back(); first.unmount();
  attempt = { ...attempt, windowProctoring: { warningCount: 2, totalAwayMillis: 9000 } };
  const { result } = renderHook(() => useAttemptFullscreen(attempt, false, endsAt));
  expect(result.current.stats).toEqual({ warningCount: 2, totalAwayMillis: 9000 });
});

it("restores an episode that crosses the threshold during refresh", async () => {
  const first = await start();
  leave(); advance(2000); first.unmount();
  advance(2000);
  fullscreen = null;
  const { result } = renderHook(() => useAttemptFullscreen(attempt, false, endsAt));
  expect(result.current.stats).toEqual({ warningCount: 1, totalAwayMillis: 4000 });
});

it("restores statistics even when the browser clock is behind the server clock", async () => {
  attempt.startedAt = new Date(Date.parse(attempt.startedAt!) + 300000).toISOString();
  attempt.deadlineAt = new Date(Date.parse(attempt.deadlineAt!) + 300000).toISOString();
  const first = await start();
  leave(); advance(4000); first.unmount();
  fullscreen = null;
  const { result } = renderHook(() => useAttemptFullscreen(attempt, false, endsAt));
  expect(result.current.stats).toEqual({ warningCount: 1, totalAwayMillis: 4000 });
});

it("caps an ongoing episode at the deadline and does not add later time", async () => {
  const { result } = await start();
  advance(55000); leave(); advance(10000); back();
  expect(result.current.stats).toEqual({ warningCount: 1, totalAwayMillis: 5000 });
});

it("stops tracking and exits fullscreen when submission finishes", async () => {
  const view = renderHook(({ done }) => useAttemptFullscreen(attempt, done, endsAt), { initialProps: { done: false } });
  await act(() => view.result.current.enterFullscreen());
  view.rerender({ done: true });
  expect(document.exitFullscreen).toHaveBeenCalledOnce();
  leave(); advance(5000);
  expect(view.result.current.stats.warningCount).toBe(0);
});

it("shows a permission error and keeps the gate closed if fullscreen is denied", async () => {
  vi.mocked(document.documentElement.requestFullscreen).mockRejectedValue(new Error("Permission denied"));
  const { result } = renderHook(() => useAttemptFullscreen(attempt, false, endsAt));
  await act(() => result.current.enterFullscreen());
  expect(result.current.error).toBe("Permission denied");
  expect(result.current.needsFullscreen).toBe(true);
});


it("emits one stable monitoring action for a merged departure and another for the next episode", async () => {
  const onDeparture = vi.fn(async (_event: import("../components/exam/ScreenExitWarning").ScreenExitEvent) => {});
  const view = renderHook(() => useAttemptFullscreen(attempt, false, endsAt, onDeparture));
  await act(() => view.result.current.enterFullscreen());
  leave(); advance(2999);
  expect(onDeparture).not.toHaveBeenCalled();
  await act(async () => { vi.advanceTimersByTime(1); });
  expect(onDeparture).toHaveBeenCalledOnce();
  expect(onDeparture.mock.calls[0][0]).toMatchObject({ actionId: "window:attempt:1", reason: "TAB_SWITCH" });
  advance(6000); back();
  expect(onDeparture).toHaveBeenCalledOnce();
  leave();
  await act(async () => { vi.advanceTimersByTime(3000); });
  expect(onDeparture).toHaveBeenCalledTimes(2);
  expect(onDeparture.mock.calls[1][0]).toMatchObject({ actionId: "window:attempt:2" });
});

it("replays a failed delivery after refresh with its original key and timestamp", async () => {
  const failed = vi.fn(async (_event: import("../components/exam/ScreenExitWarning").ScreenExitEvent) => { throw new Error("offline"); });
  const first = renderHook(() => useAttemptFullscreen(attempt, false, endsAt, failed));
  leave();
  await act(async () => { vi.advanceTimersByTime(3000); });
  expect(failed).toHaveBeenCalledOnce();
  const event = failed.mock.calls[0][0];
  first.unmount();
  const recovered = vi.fn(async (_event: import("../components/exam/ScreenExitWarning").ScreenExitEvent) => {});
  await act(async () => { renderHook(() => useAttemptFullscreen(attempt, false, endsAt, recovered)); });
  expect(recovered).toHaveBeenCalledExactlyOnceWith(event);
});

it("does not emit departures while monitoring has suspended the exam", () => {
  const onDeparture = vi.fn(async (_event: import("../components/exam/ScreenExitWarning").ScreenExitEvent) => {});
  renderHook(() => useAttemptFullscreen(attempt, false, endsAt, onDeparture, true));
  leave(); advance(5000); back();
  expect(onDeparture).not.toHaveBeenCalled();
});


it("acknowledges successful delivery after a pause suspends its producer", async () => {
  let resolveDelivery: () => void = () => {};
  const delivered = vi.fn((_event: import("../components/exam/ScreenExitWarning").ScreenExitEvent) => new Promise<void>((resolve) => { resolveDelivery = resolve; }));
  const first = renderHook(({ suspended }) => useAttemptFullscreen(attempt, false, endsAt, delivered, suspended), { initialProps: { suspended: false } });
  leave();
  await act(async () => { vi.advanceTimersByTime(3000); });
  first.rerender({ suspended: true });
  await act(async () => { resolveDelivery(); });
  first.unmount();
  const afterResume = vi.fn(async (_event: import("../components/exam/ScreenExitWarning").ScreenExitEvent) => {});
  await act(async () => { renderHook(() => useAttemptFullscreen(attempt, false, endsAt, afterResume)); });
  expect(afterResume).not.toHaveBeenCalled();
});
