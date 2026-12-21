import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { AssignmentResults } from "./AssignmentResults";
import type { ReviewAllocationPreview } from "../../types/peer_review";

it("renders review details without identifiers even when upstream display names contain UUIDs", () => {
  const assignmentId = "e0121220-0000-4000-8000-000000000301";
  const participant = "e0121220-0000-4000-8000-000000000211";
  const rubric = "e0121220-0000-4000-8000-000000000010";
  const row: ReviewAllocationPreview = {
    assignmentId, assessmentId: "assessment", type: "PEER", configurationVersion: 0, managementVersion: 0,
    reviewedAnswers: 0, answerCount: 3, rubricId: rubric, rubricName: rubric, versionNumber: 1,
    dueAt: null, status: "ASSIGNED",
    reviewer: { id: participant, name: participant, email: "", hasSubmission: true },
    author: { id: "author", name: "Bob", email: "", hasSubmission: true },
  };
  const { container } = render(<AssignmentResults assignments={[row]} excludedLearners={[]} />);
  expect(screen.getByRole("columnheader", { name: "Reviewer" })).toBeInTheDocument();
  expect(screen.getByText("Bob")).toBeInTheDocument();
  expect(screen.getByText("Assessment rubric")).toBeInTheDocument();
  for (const id of [assignmentId, participant, rubric]) expect(container).not.toHaveTextContent(id);
  expect(screen.queryByText(/REV-/)).not.toBeInTheDocument();
  expect(container.querySelector(`[title="${assignmentId}"]`)).toBeNull();
  expect(row.assignmentId).toBe(assignmentId);
});

it("places Check review in the final column and opens the submitted assignment", () => {
  const row: ReviewAllocationPreview = {
    assignmentId: "submitted-review", assessmentId: "assessment", type: "PEER", configurationVersion: 0, managementVersion: 0,
    reviewedAnswers: 3, answerCount: 3, rubricId: "rubric", rubricName: "Java rubric", versionNumber: 1,
    dueAt: null, status: "SUBMITTED",
    reviewer: { id: "reviewer", name: "Alice", email: "", hasSubmission: true },
    author: { id: "author", name: "Bob", email: "", hasSubmission: true },
  };
  render(<AssignmentResults showCheckReview assignments={[row, { ...row, assignmentId: "pending-review", status: "ASSIGNED", reviewedAnswers: 0 }]} excludedLearners={[]} />);
  expect(screen.getAllByRole("columnheader").at(-1)).toHaveTextContent("Actions");
  const submitted = screen.getAllByRole("row")[1];
  const link = within(within(submitted).getAllByRole("cell").at(-1)!).getByRole("link", { name: "Check review" });
  const url = new URL(link.getAttribute("href")!, "http://localhost");
  expect(url.pathname).toBe("/peer-reviews/instructor/submitted-review");
  expect(url.searchParams.get("returnTo")).toBe("/peer-reviews/assignments?assessmentId=assessment&type=PEER&round=1");
  expect(screen.getByRole("button", { name: "Check review" })).toBeDisabled();
});
