import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { InterviewResultsContent } from "./InterviewResultsPage";
import type { InterviewResultsGateway } from "../api/interview_results.api";

const row = { sessionId: "s-1", candidateName: "Lan Tran", candidateEmail: "lan@example.test", position: "Java", departmentId: 10, status: "APPROVED" as const,
  score100: 77.5, rank: "Proficient" as const, finishedAt: "2026-12-08T10:00:00Z", resultShare: "SHARED" as const };
const waiting = { ...row, sessionId: "s-2", candidateName: null, candidateEmail: null, position: null, departmentId: null, status: "PENDING_REVIEW" as const, score100: null, rank: null, resultShare: null };
const summary = { total: 25, approved: 20, pendingReview: 3, rejected: 2, averageScore: 70.75, generatedAt: "2026-12-14T03:00:00Z",
  statuses: [{ key: "APPROVED", label: "APPROVED", count: 20 }, { key: "PENDING_REVIEW", label: "PENDING_REVIEW", count: 3 }],
  positions: [{ key: "Java", label: "Java", count: 25 }], ranks: [{ key: "Proficient", label: "Proficient", count: 20 }] };
let gateway: InterviewResultsGateway;

beforeEach(() => {
  gateway = {
    options: vi.fn().mockResolvedValue({ departments: [{ id: 10, label: "Java Academy" }], positions: ["Java"] }),
    preview: vi.fn().mockResolvedValue({ content: [row, waiting], totalElements: 25, totalPages: 2, number: 0 }),
    summary: vi.fn().mockResolvedValue(summary),
    download: vi.fn().mockResolvedValue(new Blob(["x"])),
  };
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});

function show() {
  return render(<MemoryRouter><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <InterviewResultsContent gateway={gateway} /></QueryClientProvider></MemoryRouter>);
}
const view = () => fireEvent.click(screen.getByRole("button", { name: "View report" }));

it("shows totals and candidates once the filters are applied", async () => {
  show();
  expect(screen.getByText(/Choose conditions above/)).toBeInTheDocument();
  expect(gateway.preview).not.toHaveBeenCalled();
  view();
  const table = await screen.findByRole("table", { name: "Interview results" });
  expect(within(table).getByRole("link", { name: "Lan Tran" })).toHaveAttribute("href", "/interviews/s-1/report");
  expect(within(table).getByText("Java Academy")).toBeInTheDocument();
  expect(within(table).getByText("75.01–100")).toBeInTheDocument();
  expect(within(table).queryByText("Proficient")).not.toBeInTheDocument();
  expect(within(table).getByText("77.5")).toBeInTheDocument();
  expect(within(table).getByRole("columnheader", { name: "Candidate result" })).toBeInTheDocument();
  expect(within(table).getByText("Shared")).toBeInTheDocument();
  expect(within(table).getByRole("link", { name: "Unnamed candidate" })).toBeInTheDocument();
  expect(within(table).getByText("Waiting for review")).toBeInTheDocument();
  expect(within(screen.getByLabelText("Interview result totals")).getByText("70.75")).toBeInTheDocument();
});

it("sends the chosen filters and pages with them", async () => {
  show();
  await screen.findByRole("option", { name: "Java Academy" });
  fireEvent.change(screen.getByLabelText("Department"), { target: { value: "10" } });
  fireEvent.change(screen.getByLabelText("Score band"), { target: { value: "Proficient" } });
  fireEvent.change(screen.getByLabelText("Search candidates"), { target: { value: "  lan " } });
  view();
  await screen.findByRole("table", { name: "Interview results" });
  const criteria = { departmentId: 10, rank: "Proficient", search: "lan" };
  expect(gateway.preview).toHaveBeenCalledWith(criteria, 0, expect.any(AbortSignal));
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() => expect(gateway.preview).toHaveBeenLastCalledWith(criteria, 1, expect.any(AbortSignal)));
});

it("groups by position, rank and status", async () => {
  show(); view();
  await screen.findByRole("table", { name: "Interview results" });
  fireEvent.click(screen.getByRole("button", { name: "By status" }));
  const table = screen.getByRole("table", { name: "Interview status report" });
  expect(within(table).getByText("Approved")).toBeInTheDocument();
  expect(screen.queryByRole("table", { name: "Interview results" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "By score band" }));
  expect(screen.getByRole("table", { name: "Score band report" })).toBeInTheDocument();
});

it("exports the open view with the applied filters and chosen columns", async () => {
  show();
  expect(screen.getByRole("button", { name: "Export Excel" })).toBeDisabled();
  view();
  await screen.findByRole("table", { name: "Interview results" });
  fireEvent.click(screen.getByRole("button", { name: "Columns (9/9)" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Email" }));
  fireEvent.click(screen.getByRole("button", { name: "Export Excel" }));
  await waitFor(() => expect(gateway.download).toHaveBeenCalledWith({ criteria: {}, kind: "DETAIL", format: "XLSX",
    fields: ["candidateName", "position", "department", "status", "score100", "rank", "resultShare", "finishedAt"] }));
  fireEvent.click(screen.getByRole("button", { name: "By score band" }));
  fireEvent.change(screen.getByLabelText("Export format"), { target: { value: "CSV" } });
  await waitFor(() => expect(screen.getByRole("button", { name: "Export CSV" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
  await waitFor(() => expect(gateway.download).toHaveBeenLastCalledWith({ criteria: {}, kind: "RANK", format: "CSV", fields: [] }));
});

it("does not export filters that were changed but not applied", async () => {
  show(); view();
  await screen.findByRole("table", { name: "Interview results" });
  fireEvent.change(screen.getByLabelText("Search candidates"), { target: { value: "new" } });
  expect(screen.getByRole("button", { name: "Export Excel" })).toBeDisabled();
  expect(screen.getByText(/Filters changed/)).toBeInTheDocument();
});

it("says why an export failed", async () => {
  vi.mocked(gateway.download).mockRejectedValue(new Error("Export is unavailable. Try again later."));
  show(); view();
  await screen.findByRole("table", { name: "Interview results" });
  fireEvent.click(screen.getByRole("button", { name: "Export Excel" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Export is unavailable. Try again later.");
});

it("rejects a reversed date range before asking the server", () => {
  show();
  fireEvent.change(screen.getByLabelText("Finished from"), { target: { value: "2026-12-09" } });
  fireEvent.change(screen.getByLabelText("Finished through"), { target: { value: "2026-12-08" } });
  view();
  expect(screen.getByRole("alert")).toHaveTextContent("Start date must not be after end date.");
  expect(gateway.preview).not.toHaveBeenCalled();
});

it("offers a retry when loading fails and says when nothing matches", async () => {
  vi.mocked(gateway.preview).mockRejectedValueOnce({ response: { data: { message: "Down" } } });
  show(); view();
  expect(await screen.findByRole("alert")).toHaveTextContent("Down");
  vi.mocked(gateway.summary).mockResolvedValue({ ...summary, total: 0, averageScore: null });
  vi.mocked(gateway.preview).mockResolvedValue({ content: [], totalElements: 0, totalPages: 0, number: 0 });
  fireEvent.click(screen.getByRole("button", { name: "Retry report" }));
  expect(await screen.findByText("No interviews match these conditions.")).toBeInTheDocument();
});
