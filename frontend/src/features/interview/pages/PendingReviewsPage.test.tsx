import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { PendingReviewsContent } from "./PendingReviewsPage";
import type { FailedGrading, PendingReview, PendingReviewGateway } from "../api/interview_http.api";

const row = (id: string, more: Partial<PendingReview> = {}): PendingReview => ({
  sessionId: id, candidateName: `Candidate ${id}`, candidateEmail: `${id}@example.test`, endedAt: "2026-12-09T09:30:00Z", version: 3,
  score100: 59.7, rank: "Experienced", notes: ["Không dùng được bản ghi; chỉ chấm dựa trên transcript."], edited: false, ...more,
});
const page = <T,>(rows: T[]) => ({ content: rows, totalElements: rows.length, totalPages: 1, number: 0 });
const failedRow = (id: string, more: Partial<FailedGrading> = {}): FailedGrading => ({
  sessionId: id, candidateName: `Failed ${id}`, candidateEmail: `${id}@example.test`, endedAt: "2026-12-09T09:30:00Z",
  error: "The interviewer has no saved Gemini API key; save one and retry", ...more,
});
const queued = async (ids: string[]) => ids.map(sessionId => ({ sessionId, outcome: "QUEUED", message: null }));

function gatewayWith(rows: PendingReview[], more: Partial<PendingReviewGateway> = {}): PendingReviewGateway {
  return {
    listPending: vi.fn().mockResolvedValue(page(rows)),
    approveMany: vi.fn().mockImplementation(async items => items.map((item: { sessionId: string }) => ({ sessionId: item.sessionId, outcome: "APPROVED", message: null }))),
    regradeMany: vi.fn().mockImplementation(async (items: { sessionId: string }[]) => queued(items.map(item => item.sessionId))),
    listFailed: vi.fn().mockResolvedValue(page<FailedGrading>([])),
    retryMany: vi.fn().mockImplementation(async (ids: string[]) => queued(ids)),
    listGrading: vi.fn().mockResolvedValue(grading()),
    ...more,
  };
}

function show(gateway: PendingReviewGateway) {
  return render(<MemoryRouter><PendingReviewsContent gateway={gateway} pollMs={20} /></MemoryRouter>);
}
const grading = (...ids: string[]) => page(ids.map(id => ({ sessionId: id, candidateName: `Candidate ${id}`, candidateEmail: null, endedAt: null })));

const tableRow = (name: string) => screen.getByRole("row", { name: new RegExp(name) });

describe("Pending reviews page", () => {
  it("lists held reports with their reason and score", async () => {
    show(gatewayWith([row("a", { edited: true, version: 5 })]));
    const line = await screen.findByRole("row", { name: /Candidate a/ });
    expect(within(line).getByText("a@example.test")).toBeInTheDocument();
    expect(within(line).getByText("59.7 / 100")).toBeInTheDocument();
    expect(within(line).getByText("Score band · 50.01–75")).toBeInTheDocument();
    expect(within(line).getByText("Không dùng được bản ghi; chỉ chấm dựa trên transcript.")).toBeInTheDocument();
    expect(within(line).getByText("Edited")).toBeInTheDocument();
    expect(within(line).getByRole("link", { name: "Open" })).toHaveAttribute("href", "/interviews/a/report");
  });

  it("says how many criteria were scored and why the rest were not", async () => {
    show(gatewayWith([row("a", { score100: null, rank: null, notes: [], criteriaCount: 3, unscored: [
      { name: "Senior reasoning", reason: "No trade-offs were discussed." }, { name: "Testing", reason: "The topic was never reached." }] })]));
    const line = await screen.findByRole("row", { name: /Candidate a/ });
    expect(within(line).getByText("1 of 3 scored")).toBeInTheDocument();
    expect(within(line).queryByText("No reason given")).toBeNull();
    const details = within(line).getByText("Not enough evidence for 2 criteria").closest("details")!;
    expect(details).not.toHaveAttribute("open");
    expect(details).toHaveTextContent("Senior reasoning: No trade-offs were discussed.");
    expect(details).toHaveTextContent("Testing: The topic was never reached.");
  });

  it("still lists a report when the server does not send the unscored criteria", async () => {
    show(gatewayWith([row("a", { score100: null, rank: null, notes: [] })]));
    const line = await screen.findByRole("row", { name: /Candidate a/ });
    expect(within(line).getByText("No score")).toBeInTheDocument();
    expect(within(line).getByText("No reason given")).toBeInTheDocument();
  });

  it("cannot approve before anything is selected", async () => {
    show(gatewayWith([row("a")]));
    await screen.findByRole("row", { name: /Candidate a/ });
    expect(screen.getByRole("button", { name: /^Approve/ })).toBeDisabled();
  });

  it("approves the selected reports in one request", async () => {
    const gateway = gatewayWith([row("a", { version: 3 }), row("b", { version: 7 }), row("c")]);
    show(gateway);
    await screen.findByRole("row", { name: /Candidate a/ });
    fireEvent.click(within(tableRow("Candidate a")).getByRole("checkbox"));
    fireEvent.click(within(tableRow("Candidate b")).getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Approve 2 reports" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Approve 2 reports as they are?");
    fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(gateway.approveMany).toHaveBeenCalledTimes(1));
    expect(gateway.approveMany).toHaveBeenCalledWith([{ sessionId: "a", expectedVersion: 3 }, { sessionId: "b", expectedVersion: 7 }]);
  });

  it("selects the whole page at once", async () => {
    show(gatewayWith([row("a"), row("b"), row("c")]));
    await screen.findByRole("row", { name: /Candidate a/ });
    fireEvent.click(screen.getByRole("checkbox", { name: "Select all" }));
    expect(screen.getByRole("button", { name: "Approve 3 reports" })).toBeEnabled();
  });

  it("keeps the rows that failed with their reason and clears the selection", async () => {
    const listPending = vi.fn()
      .mockResolvedValueOnce(page([row("a"), row("b")]))
      .mockResolvedValueOnce(page([row("b")]));
    const approveMany = vi.fn().mockResolvedValue([
      { sessionId: "a", outcome: "APPROVED", message: null },
      { sessionId: "b", outcome: "VERSION_CHANGED", message: "The report changed after the list was loaded" },
    ]);
    show(gatewayWith([], { listPending, approveMany }));
    await screen.findByRole("row", { name: /Candidate a/ });
    fireEvent.click(screen.getByRole("checkbox", { name: "Select all" }));
    fireEvent.click(screen.getByRole("button", { name: "Approve 2 reports" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Approve" }));
    expect(await screen.findByText("Approved 1 of 2.")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("row", { name: /Candidate a/ })).not.toBeInTheDocument());
    expect(within(tableRow("Candidate b")).getByText("Changed since this list was loaded — open it to check.")).toBeInTheDocument();
    expect(within(tableRow("Candidate b")).getByRole("checkbox")).not.toBeChecked();
  });

  it("says when nothing is waiting", async () => {
    show(gatewayWith([]));
    expect(await screen.findByText("No reports are waiting for review.")).toBeInTheDocument();
  });

  it("offers to try again when the list cannot be loaded", async () => {
    const listPending = vi.fn().mockRejectedValueOnce(new Error("Network Error")).mockResolvedValueOnce(page([row("a")]));
    show(gatewayWith([], { listPending }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("row", { name: /Candidate a/ })).toBeInTheDocument();
  });

  it("has the AI grade the selected reports again in one request", async () => {
    const gateway = gatewayWith([row("a", { version: 3 }), row("b", { version: 7 }), row("c")]);
    show(gateway);
    await screen.findByRole("row", { name: /Candidate a/ });
    expect(screen.getByRole("button", { name: /^Re-grade/ })).toBeDisabled();
    fireEvent.click(within(tableRow("Candidate a")).getByRole("checkbox"));
    fireEvent.click(within(tableRow("Candidate b")).getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Re-grade 2 with AI" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Have the AI grade 2 reports again?");
    expect(dialog).toHaveTextContent("Your edits to these reports are dropped");
    fireEvent.click(within(dialog).getByRole("button", { name: "Re-grade" }));
    await waitFor(() => expect(gateway.regradeMany).toHaveBeenCalledTimes(1));
    expect(gateway.regradeMany).toHaveBeenCalledWith([{ sessionId: "a", expectedVersion: 3 }, { sessionId: "b", expectedVersion: 7 }]);
    expect(await screen.findByText("Sent 2 of 2 for AI grading.")).toBeInTheDocument();
    expect(gateway.approveMany).not.toHaveBeenCalled();
  });

  it("lists interviews whose AI grading failed, with the reason", async () => {
    show(gatewayWith([row("a")], { listFailed: vi.fn().mockResolvedValue(page([failedRow("x")])) }));
    fireEvent.click(await screen.findByRole("tab", { name: "Grading failed (1)" }));
    const line = await screen.findByRole("row", { name: /Failed x/ });
    expect(within(line).getByText("x@example.test")).toBeInTheDocument();
    expect(within(line).getByText("The interviewer has no saved Gemini API key; save one and retry")).toBeInTheDocument();
    expect(within(line).getByRole("link", { name: "Open" })).toHaveAttribute("href", "/interviews/x/report");
  });

  it("grades the selected failed interviews again in one request and keeps the ones it could not", async () => {
    const listFailed = vi.fn()
      .mockResolvedValueOnce(page([failedRow("x"), failedRow("y")]))
      .mockResolvedValue(page([failedRow("y")]));
    const retryMany = vi.fn().mockResolvedValue([
      { sessionId: "x", outcome: "QUEUED", message: null },
      { sessionId: "y", outcome: "NOT_FAILED", message: "Only an interview whose AI grading failed can be graded again" },
    ]);
    show(gatewayWith([], { listFailed, retryMany }));
    fireEvent.click(await screen.findByRole("tab", { name: "Grading failed (2)" }));
    await screen.findByRole("row", { name: /Failed x/ });
    expect(screen.getByRole("button", { name: /^Grade .* again/ })).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select all" }));
    fireEvent.click(screen.getByRole("button", { name: "Grade 2 again" }));
    await waitFor(() => expect(retryMany).toHaveBeenCalledWith(["x", "y"]));
    expect(await screen.findByText("Sent 1 of 2 for AI grading.")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("row", { name: /Failed x/ })).not.toBeInTheDocument());
    expect(within(screen.getByRole("row", { name: /Failed y/ })).getByText("No longer failed — it may already be grading.")).toBeInTheDocument();
  });

  it("says when no grading failed", async () => {
    show(gatewayWith([row("a")]));
    fireEvent.click(await screen.findByRole("tab", { name: "Grading failed (0)" }));
    expect(await screen.findByText("No AI grading has failed.")).toBeInTheDocument();
  });

  it("shows the reports the AI is grading again until it finishes, then their new result", async () => {
    const listPending = vi.fn()
      .mockResolvedValueOnce(page([row("a"), row("b"), row("c")]))
      .mockResolvedValueOnce(page([row("c")]))
      .mockResolvedValue(page([row("a", { score100: 88 }), row("b"), row("c")]));
    let finished = false;
    const listGrading = vi.fn()
      .mockResolvedValueOnce(grading())
      .mockImplementation(async () => finished ? grading() : grading("a", "b"));
    show(gatewayWith([], { listPending, listGrading }));
    await screen.findByRole("row", { name: /Candidate a/ });
    fireEvent.click(within(tableRow("Candidate a")).getByRole("checkbox"));
    fireEvent.click(within(tableRow("Candidate b")).getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Re-grade 2 with AI" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Re-grade" }));

    expect(await screen.findByText("AI is grading 2 interviews…")).toBeInTheDocument();
    const busy = await screen.findByRole("row", { name: /Candidate a/ });
    expect(busy).toHaveAttribute("aria-busy", "true");
    expect(within(busy).getByText("AI is grading…")).toBeInTheDocument();
    finished = true;

    await waitFor(() => expect(screen.queryByText("AI is grading 2 interviews…")).not.toBeInTheDocument());
    const done = await screen.findByRole("row", { name: /Candidate a/ });
    await waitFor(() => expect(within(done).getByText("88 / 100")).toBeInTheDocument());
    expect(within(done).getByText("New result")).toBeInTheDocument();
    expect(screen.getByText("Finished grading 2 interviews.")).toBeInTheDocument();
  });

  it("shows a failed interview grading again until the AI is done with it", async () => {
    const listFailed = vi.fn().mockResolvedValueOnce(page([failedRow("x")])).mockResolvedValue(page([]));
    const listGrading = vi.fn()
      .mockResolvedValueOnce(grading())
      .mockResolvedValueOnce(grading("x"))
      .mockResolvedValue(grading());
    show(gatewayWith([], { listFailed, listGrading }));
    fireEvent.click(await screen.findByRole("tab", { name: "Grading failed (1)" }));
    fireEvent.click(within(await screen.findByRole("row", { name: /Failed x/ })).getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Grade 1 again" }));

    expect(await screen.findByText("AI is grading 1 interview…")).toBeInTheDocument();
    expect(await screen.findByRole("row", { name: /Failed x/ })).toHaveAttribute("aria-busy", "true");
    expect(await screen.findByText("Finished grading 1 interview.")).toBeInTheDocument();
    expect(screen.queryByRole("row", { name: /Failed x/ })).not.toBeInTheDocument();
  });

  it("shows interviews already being graded when the page opens", async () => {
    show(gatewayWith([row("c")], { listGrading: vi.fn().mockResolvedValueOnce(grading("z")).mockResolvedValue(grading("z")) }));
    expect(await screen.findByText("AI is grading 1 interview…")).toBeInTheDocument();
    expect(screen.getByText("Candidate z")).toBeInTheDocument();
  });
});

it("blocks bulk approval for missing scores and supports keyboard tab switching", async () => {
  show(gatewayWith([row("missing", { score100: null, rank: null })]));
  fireEvent.click(await screen.findByLabelText("Select Candidate missing"));
  expect(screen.getByRole("button", { name: /^Approve/ })).toBeDisabled();
  expect(screen.getByText(/selected reports with missing scores/)).toBeInTheDocument();
  const held = screen.getByRole("tab", { name: /Waiting for review/ });
  fireEvent.keyDown(held, { key: "ArrowRight" });
  expect(screen.getByRole("tab", { name: /Grading failed/ })).toHaveFocus();
});
