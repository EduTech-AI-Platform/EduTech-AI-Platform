import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { expect, it, vi } from "vitest";
import http from "@/shared/api/axios";
import { createInterviewHttpGateway, type InterviewReport } from "../api/interview_http.api";
import { ReportHeader } from "./ReportHeader";

vi.mock("@/shared/api/axios", () => ({ default: { get: vi.fn() } }));

const report: InterviewReport = {
  owner: true, status: "PENDING_REVIEW", reportStatus: "DONE", lastError: null, sessionId: "a",
  version: 2, model: null, generatedAt: null, rubric: null, language: "vi", ai: null, review: null,
  transcript: [{ startMs: 10, endMs: 47000, speaker: "CANDIDATE", text: "Xin chào" }],
  score100: null, rank: null, decidedAt: null, autoApproved: false,
};

function Location() {
  return <output>{useLocation().pathname}</output>;
}

it("shows session metadata, length and history only for the owner", async () => {
  vi.mocked(http.get).mockResolvedValueOnce({ data: { contactName: "Lan Anh", position: "Java", startedAt: "2026-12-09T02:00:00Z",
    candidate: { userId: 72 }, history: [{ sequenceNumber: 1, toStatus: "REPORTING", changedAt: "2026-12-09T02:00:47Z", reason: "Hoàn tất phỏng vấn" }] } });
  const subject = await createInterviewHttpGateway().getSubject("a");
  const { rerender } = render(<ReportHeader report={report} subject={subject} dirty={false} actions={null} />);
  expect(screen.getByText("Java · 9 Dec 2026")).toBeInTheDocument();
  expect(screen.getByText("00:47")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Status history" }));
  expect(within(screen.getByRole("dialog")).getByText("Hoàn tất phỏng vấn")).toBeInTheDocument();
  rerender(<ReportHeader report={{ ...report, owner: false }} subject={subject} dirty={false} actions={null} />);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByRole("button", { name: "Pending reviews" })).toBeNull();
});

it("loads pending reports on demand and guards unsaved edits", async () => {
  vi.mocked(http.get).mockClear().mockResolvedValueOnce({ data: {
    content: [{ sessionId: "b", candidateName: "Anh Mai" }], totalPages: 1, number: 0,
  } });
  render(<MemoryRouter><ReportHeader report={report} dirty actions={null} /><Location /></MemoryRouter>);
  expect(http.get).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Pending reviews" }));
  fireEvent.click(await screen.findByRole("button", { name: "Anh Mai" }));
  expect(screen.getByText("/")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Discard and switch" }));
  expect(screen.getByText("/interviews/b/report")).toBeInTheDocument();
});
