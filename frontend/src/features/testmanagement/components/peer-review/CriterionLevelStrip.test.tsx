import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { CriterionLevelStrip } from "./CriterionLevelStrip";
import { ReviewCriteriaForm } from "./ReviewCriteriaForm";
import { defaultLevels } from "../../utils/rubric_levels";
import type { AssignedReviewAnswerPreview } from "../../types/assigned_review";

describe("CriterionLevelStrip", () => {
  it("highlights the level containing the score", () => {
    render(<CriterionLevelStrip levels={defaultLevels(5)} score={3} />);
    expect(screen.getByRole("button", { name: /Meets 2–3.74/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Excellent 3.75–5/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("highlights nothing in a gap", () => {
    render(<CriterionLevelStrip levels={[{ label: "Low", minScore: 0, maxScore: 1.99, description: "" }, { label: "High", minScore: 3, maxScore: 5, description: "" }]} score={2.5} />);
    expect(screen.getAllByRole("button").every(button => button.getAttribute("aria-pressed") === "false")).toBe(true);
  });

  it("renders nothing without levels", () => {
    const { container } = render(<CriterionLevelStrip levels={[]} score={3} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("ReviewCriteriaForm levels", () => {
  const answer = (withLevels: boolean): AssignedReviewAnswerPreview => ({
    id: "answer-1", type: "ESSAY", questionContent: "Explain polymorphism", answerContent: "It means many forms", language: null,
    rubric: { versionNumber: 1, criteria: [
      { id: "c-1", name: "Content", description: "Ideas", maxScore: 5, levels: withLevels ? defaultLevels(5) : undefined },
      { id: "c-2", name: "Style", description: "Clarity", maxScore: 5 },
    ] },
  });
  const show = (withLevels: boolean, readOnly = false) => {
    const onChange = vi.fn();
    render(<ReviewCriteriaForm answer={answer(withLevels)} draft={{ "answer-1": { "c-1": { score: "", comment: "Good" } } }} results={[]} readOnly={readOnly} pending={false} onChange={onChange} />);
    return onChange;
  };

  it("clicking a level fills its max", () => {
    const onChange = show(true);
    fireEvent.click(screen.getByRole("button", { name: /Excellent 3.75–5/ }));
    expect(onChange).toHaveBeenCalledWith("answer-1", "c-1", "5", "Good");
  });

  it("renders criteria without levels unchanged", () => {
    show(false);
    expect(screen.queryByRole("button", { name: /Not yet/ })).not.toBeInTheDocument();
  });

  it("disables levels when the form is locked", () => {
    show(true, true);
    expect(screen.getByRole("button", { name: /Excellent 3.75–5/ })).toBeDisabled();
  });
});
