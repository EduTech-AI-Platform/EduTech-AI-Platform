import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PolicyRulesEditor } from "./PolicyRulesEditor";

afterEach(cleanup);

describe("policy rule switches", () => {
  it.each([
    ["SCORE_VISIBILITY", "Score visibility", "Answer visibility"],
    ["ANSWER_VISIBILITY", "Answer visibility", "Score visibility"],
  ])("enables %s after submission and removes only that rule when disabled", (type, label, otherLabel) => {
    const onChange = vi.fn();
    const otherType = type === "SCORE_VISIBILITY" ? "ANSWER_VISIBILITY" : "SCORE_VISIBILITY";
    const other = { type: otherType, config: { mode: "AFTER_SUBMIT" } };
    const view = render(<PolicyRulesEditor value={[other]} onChange={onChange} />);
    expect(screen.getByRole("switch", { name: label })).toHaveAttribute("aria-checked", "false");
    expect(screen.queryByLabelText("Release mode")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("switch", { name: label }));
    const enabled = [other, { type, config: { mode: "AFTER_SUBMIT" } }];
    expect(onChange).toHaveBeenLastCalledWith(enabled);
    view.rerender(<PolicyRulesEditor value={enabled} onChange={onChange} />);
    expect(screen.getByRole("switch", { name: label })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByRole("switch", { name: label }));
    expect(onChange).toHaveBeenLastCalledWith([other]);
    expect(screen.getByRole("switch", { name: otherLabel })).toHaveAttribute("aria-checked", "true");
  });

  it.each(["SCORE_VISIBILITY", "ANSWER_VISIBILITY"])("shows a historical NEVER %s as off and replaces it when enabled", (type) => {
    const onChange = vi.fn();
    render(<PolicyRulesEditor value={[{ type, config: { mode: "NEVER" } }]} onChange={onChange} />);
    const label = type === "SCORE_VISIBILITY" ? "Score visibility" : "Answer visibility";
    expect(screen.getByRole("switch", { name: label })).toHaveAttribute("aria-checked", "false");
    fireEvent.click(screen.getByRole("switch", { name: label }));
    expect(onChange).toHaveBeenLastCalledWith([{ type, config: { mode: "AFTER_SUBMIT" } }]);
  });

  it("preserves an existing release schedule without silently publishing results earlier", () => {
    const onChange = vi.fn();
    const value = [{ type: "SCORE_VISIBILITY", config: { mode: "AT_TIME", releaseAt: "2026-12-01T10:00:00Z" } }];
    render(<PolicyRulesEditor value={value} onChange={onChange} />);
    expect(screen.getByText(/Saved setting:.*Turn off and on to show after submission/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Release mode")).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("switch", { name: "Score visibility" }));
    expect(onChange).toHaveBeenLastCalledWith([]);
    expect(value[0].config.mode).toBe("AT_TIME");
  });

  it("keeps visibility controls read only when disabled", () => {
    const onChange = vi.fn();
    render(<PolicyRulesEditor value={[]} onChange={onChange} disabled />);
    expect(screen.getByRole("switch", { name: "Score visibility" })).toBeDisabled();
    expect(screen.getByRole("switch", { name: "Answer visibility" })).toBeDisabled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("keeps random questions visible, off and disabled when all slots are required", () => {
    render(<PolicyRulesEditor value={[{ type: "RANDOMIZE_QUESTIONS", config: null }]} onChange={vi.fn()} fixedQuestions />);
    const random = screen.getByRole("switch", { name: "Randomize questions" });
    expect(random).toBeDisabled();
    expect(random).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("switch", { name: "Randomize answers" })).not.toBeDisabled();
    expect(screen.getByText("All question slots are already filled by required questions.")).toBeInTheDocument();
  });

  it("allows random questions when there are remaining slots", () => {
    render(<PolicyRulesEditor value={[{ type: "RANDOMIZE_QUESTIONS", config: null }]} onChange={vi.fn()} />);
    const random = screen.getByRole("switch", { name: "Randomize questions" });
    expect(random).not.toBeDisabled();
    expect(random).toHaveAttribute("aria-checked", "true");
  });
});
