import { StrictMode } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { CandidateResultContent } from "./CandidateResultPage";
import type { CandidateResult } from "../api/interview_share.api";

const result: CandidateResult = { candidateName: "Lan Tran", title: "Java Fresher", interviewedAt: "2026-12-14T02:00:00Z", score100: 77.5, rank: "Proficient",
  reviewedByInterviewer: true, summary: "Good base", criteria: [{ name: "Java", score: 6.5, maxScore: 8 }, { name: "Teamwork", score: null, maxScore: 4 }],
  strengths: ["Clear"], improvements: ["Locking"], expiresAt: "2027-01-13T03:00:00Z" };
const missing = { response: { status: 404, data: { message: "This result link is not available. Ask the person who invited you for a new one." } } };

beforeEach(() => { sessionStorage.clear(); window.history.replaceState(null, "", "/interview/result?token=secret-token"); });

it("shows the result and takes the token out of the address", async () => {
  const open = vi.fn().mockResolvedValue(result);
  render(<StrictMode><CandidateResultContent open={open} /></StrictMode>);
  expect(await screen.findByRole("heading", { name: "Your interview result" })).toBeInTheDocument();
  expect(open).toHaveBeenCalledWith("secret-token");
  expect(window.location.href).not.toContain("secret-token");
  expect(screen.getByText("77.5")).toBeInTheDocument();
  expect(screen.getByText("Reviewed by your interviewer")).toBeInTheDocument();
  expect(screen.getByText("Lan Tran · Java Fresher · 14 Dec 2026")).toBeInTheDocument();
  // Điểm nằm trong thang bốn mức, mức đạt được được đánh dấu.
  expect(screen.getByTestId("rank-marker")).toHaveStyle({ left: "77.5%" });
  expect(screen.getByText("Beginner")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "What went well" })).toBeInTheDocument();
  expect(screen.getByText("6.5 / 8")).toBeInTheDocument();
  expect(screen.getByText("Not scored")).toBeInTheDocument();
  expect(screen.getByText(/works until 13 Jan 2027/)).toBeInTheDocument();
});

it("still opens after a reload, when the address has no token", async () => {
  const open = vi.fn().mockResolvedValue(result);
  const first = render(<CandidateResultContent open={open} />);
  await screen.findByText("77.5");
  first.unmount();
  render(<CandidateResultContent open={open} />);
  await screen.findByText("77.5");
  expect(open).toHaveBeenLastCalledWith("secret-token");
});

it("does not claim a person reviewed an automatic approval", async () => {
  render(<CandidateResultContent open={vi.fn().mockResolvedValue({ ...result, reviewedByInterviewer: false })} />);
  expect(await screen.findByText("Scored by AI and shared by your interviewer")).toBeInTheDocument();
  expect(screen.queryByText("Reviewed by your interviewer")).not.toBeInTheDocument();
});

it("shows one message for a link that does not work, without a retry", async () => {
  render(<CandidateResultContent open={vi.fn().mockRejectedValue(missing)} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("This result link is not available.");
  expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
});

it("says the same without calling the server when there is no token", async () => {
  window.history.replaceState(null, "", "/interview/result");
  const open = vi.fn();
  render(<CandidateResultContent open={open} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("This result link is not available.");
  expect(open).not.toHaveBeenCalled();
});

it("can retry when the service is down", async () => {
  const open = vi.fn().mockRejectedValueOnce(new Error("Network Error")).mockResolvedValue(result);
  render(<CandidateResultContent open={open} />);
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
  expect(await screen.findByText("77.5")).toBeInTheDocument();
});

it("shows policy-selected practice feedback without a score or rank", async () => {
  render(<CandidateResultContent open={vi.fn().mockResolvedValue({ ...result, purpose: "MOCK_INTERVIEW", score100: null, rank: null, summary: null, criteria: [], pdfAllowed: true })} />);
  expect(await screen.findByText("Your practice feedback")).toBeInTheDocument();
  expect(screen.queryByText("/ 100")).not.toBeInTheDocument();
  expect(screen.queryByText("Summary")).not.toBeInTheDocument();
  expect(screen.getByText("Print / Save as PDF")).toBeInTheDocument();
});
