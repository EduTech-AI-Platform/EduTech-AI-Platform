import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AssessmentReviewList } from "./AssessmentReviewList";
import { createReviewAssignmentPreviewGateway } from "../../api/peer_review_preview.api";

async function fixture() {
  const options = await createReviewAssignmentPreviewGateway().load();
  const base = options.assessments[0];
  const rows = options.assignments[base.id];
  options.assessments = Array.from({ length: 12 }, (_, index) => ({ ...base, id: `assessment-${index + 1}`, title: `Essay Practice ${index + 1}` }));
  options.assignments = Object.fromEntries(options.assessments.map(item => [item.id, rows.map(row => ({ ...row, assessmentId: item.id }))]));
  return options;
}
describe("Assessment list pagination", () => {
  it("shows at most five cards and keeps next, previous and open actions correct", async () => {
    const options = await fixture();
    const onOpen = vi.fn();
    render(<AssessmentReviewList options={options} search="" onOpen={onOpen} />);
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(5);
    expect(screen.getByLabelText("Previous assessment page")).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Next assessment page"));
    expect(screen.getByText("Showing 6–10 of 12 assessments")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Essay Practice 6/ }));
    expect(onOpen).toHaveBeenCalledWith("assessment-6");
    fireEvent.click(screen.getByLabelText("Next assessment page"));
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(2);
    expect(screen.getByLabelText("Next assessment page")).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Previous assessment page"));
    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();
  });
  it("resets search to page one and safely clamps pages when data shrinks", async () => {
    const options = await fixture();
    const onOpen = vi.fn();
    const view = render(<AssessmentReviewList options={options} search="" onOpen={onOpen} />);
    fireEvent.click(screen.getByLabelText("Next assessment page"));
    view.rerender(<AssessmentReviewList options={options} search="Practice 12" onOpen={onOpen} />);
    expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Essay Practice 12" })).toBeInTheDocument();
    view.rerender(<AssessmentReviewList options={options} search="" onOpen={onOpen} />);
    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Next assessment page"));
    view.rerender(<AssessmentReviewList options={{ ...options, assessments: options.assessments.slice(0, 2) }} search="" onOpen={onOpen} />);
    expect(screen.getByText("Showing 1–2 of 2 assessments")).toBeInTheDocument();
    view.rerender(<AssessmentReviewList options={options} search="No matching title" onOpen={onOpen} />);
    expect(screen.queryByRole("navigation", { name: "Assessment pagination" })).not.toBeInTheDocument();
  });
});
