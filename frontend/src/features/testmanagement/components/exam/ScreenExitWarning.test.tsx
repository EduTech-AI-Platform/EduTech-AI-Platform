import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ScreenExitWarning } from "./ScreenExitWarning";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("does not run Monitoring fullscreen or departure warnings by default", () => {
  const record = vi.fn();
  const view = render(<ScreenExitWarning requireFullscreen onScreenExit={record} />);
  Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
  document.dispatchEvent(new Event("visibilitychange"));
  Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
  document.dispatchEvent(new Event("visibilitychange"));
  document.dispatchEvent(new Event("fullscreenchange"));
  view.rerender(<ScreenExitWarning requireFullscreen onScreenExit={record} simulatedScreenExit={1} />);
  expect(record).not.toHaveBeenCalled();
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
});

it("keeps pause notices for other Monitoring violations", () => {
  render(<ScreenExitWarning pauseNoticeVisible />);
  expect(screen.getByRole("alertdialog", { name: "Exam paused" })).toBeInTheDocument();
});
