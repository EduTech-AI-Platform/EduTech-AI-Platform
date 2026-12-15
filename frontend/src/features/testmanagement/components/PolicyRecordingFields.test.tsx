import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import type { PolicyRule } from "../types/exam-policy";
import { PolicyRulesEditor } from "./PolicyRulesEditor";

function Editor({ initial = [] }: { initial?: PolicyRule[] }) {
  const [rules, setRules] = useState(initial);
  return <><PolicyRulesEditor value={rules} onChange={setRules} /><output data-testid="rules">{JSON.stringify(rules)}</output></>;
}

describe("interview recording controls", () => {
  it("renders old policies with recording off without creating or changing rules", () => {
    const onChange = vi.fn();
    render(<PolicyRulesEditor value={[{ type: "REQUIRE_FULLSCREEN", config: null }]} onChange={onChange} />);
    expect(screen.getByRole("switch", { name: "Save Video Recording" })).not.toBeChecked();
    expect(screen.getByRole("switch", { name: "Save Audio Recording" })).not.toBeChecked();
    expect(screen.getByLabelText("Compress After Days")).toBeDisabled();
    expect(screen.getByLabelText("Compress After Days")).not.toBeRequired();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("keeps switches independent, preserves old rules, and clears days when both are off", () => {
    const old = { type: "REQUIRE_FULLSCREEN", config: null };
    render(<Editor initial={[old]} />);
    const video = screen.getByRole("switch", { name: "Save Video Recording" });
    const audio = screen.getByRole("switch", { name: "Save Audio Recording" });
    const days = screen.getByLabelText("Compress After Days");
    fireEvent.click(video);
    expect(video).toBeChecked();
    expect(audio).not.toBeChecked();
    expect(days).toBeEnabled();
    expect(days).toBeRequired();
    expect(days).toHaveAttribute("aria-invalid", "true");
    fireEvent.change(days, { target: { value: "7" } });
    expect(days).toHaveAttribute("aria-invalid", "false");
    fireEvent.click(audio);
    fireEvent.click(video);
    expect(video).not.toBeChecked();
    expect(audio).toBeChecked();
    expect(days).toHaveValue(7);
    fireEvent.click(audio);
    expect(days).toBeDisabled();
    expect(days).not.toBeRequired();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(JSON.parse(screen.getByTestId("rules").textContent!)).toEqual([old, {
      type: "INTERVIEW_RECORDING", config: { saveVideoRecording: false, saveAudioRecording: false, compressAfterDays: null },
    }]);
  });

  it.each([[true, false], [false, true], [true, true], [false, false]])(
    "loads saved video=%s audio=%s and honors disabled mode", (video, audio) => {
      const onChange = vi.fn();
      render(<PolicyRulesEditor value={[{ type: "INTERVIEW_RECORDING", config: {
        saveVideoRecording: video, saveAudioRecording: audio, compressAfterDays: video || audio ? 14 : null,
      } }]} onChange={onChange} disabled />);
      const videoControl = screen.getByRole("switch", { name: "Save Video Recording" });
      const audioControl = screen.getByRole("switch", { name: "Save Audio Recording" });
      expect(videoControl).toHaveAttribute("aria-checked", String(video));
      expect(audioControl).toHaveAttribute("aria-checked", String(audio));
      expect(videoControl).toBeDisabled();
      expect(audioControl).toBeDisabled();
      expect(screen.getByLabelText("Compress After Days")).toBeDisabled();
      fireEvent.click(videoControl);
      expect(onChange).not.toHaveBeenCalled();
    });
});
