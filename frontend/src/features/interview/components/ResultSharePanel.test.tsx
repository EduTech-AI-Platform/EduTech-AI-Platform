import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ResultSharePanel } from "./ResultSharePanel";
import type { ResultShare, ResultShareGateway } from "../api/interview_share.api";

const none: ResultShare = { state: "NOT_SHARED", recipientEmail: "lan@example.test", sharedAt: null, expiresAt: null };
const shared: ResultShare = { state: "SHARED", recipientEmail: "lan@example.test", sharedAt: "2026-12-14T03:00:00Z", expiresAt: "2027-01-13T03:00:00Z" };

function gatewayWith(current: ResultShare): ResultShareGateway {
  return { get: vi.fn().mockResolvedValue(current), share: vi.fn().mockResolvedValue({ ...none, state: "SENDING", sharedAt: "2026-12-14T03:00:00Z" }),
    stop: vi.fn().mockResolvedValue(none), open: vi.fn() };
}
beforeEach(() => { vi.useRealTimers(); });
afterEach(() => { vi.useRealTimers(); });

it("shares only after confirming who gets what", async () => {
  const gateway = gatewayWith(none);
  render(<ResultSharePanel interviewId="s-1" gateway={gateway} />);
  expect(await screen.findByText("Not shared")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Share result" }));
  const dialog = await screen.findByRole("dialog");
  expect(dialog).toHaveTextContent("lan@example.test");
  expect(dialog).toHaveTextContent(/score for each criterion, summary, strengths and concerns/);
  expect(gateway.share).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Send result" }));
  expect(await screen.findByText("Sending")).toBeInTheDocument();
  expect(gateway.share).toHaveBeenCalledExactlyOnceWith("s-1");
});

it("stops sharing and can send a new link", async () => {
  const gateway = gatewayWith(shared);
  render(<ResultSharePanel interviewId="s-1" gateway={gateway} />);
  expect(await screen.findByText(/works until 13 Jan 2027/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Send new link" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Stop sharing" }));
  fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Stop sharing" }));
  expect(await screen.findByText("Not shared")).toBeInTheDocument();
  expect(gateway.stop).toHaveBeenCalledWith("s-1");
});

it("cannot share without an email address", async () => {
  render(<ResultSharePanel interviewId="s-1" gateway={gatewayWith({ ...none, recipientEmail: null })} />);
  expect(await screen.findByText(/no candidate email/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Share result" })).toBeDisabled();
});

it("says when the mail failed or the link expired", async () => {
  const { unmount } = render(<ResultSharePanel interviewId="s-1" gateway={gatewayWith({ ...shared, state: "MAIL_FAILED" })} />);
  expect(await screen.findByText("Mail failed")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Send again" })).toBeEnabled();
  unmount();
  render(<ResultSharePanel interviewId="s-1" gateway={gatewayWith({ ...shared, state: "EXPIRED" })} />);
  expect(await screen.findByText("Expired")).toBeInTheDocument();
});

it("follows the mail until it is sent", async () => {
  vi.useFakeTimers();
  const gateway = gatewayWith(shared);
  vi.mocked(gateway.get).mockResolvedValueOnce({ ...none, state: "SENDING" });
  render(<ResultSharePanel interviewId="s-1" gateway={gateway} />);
  await act(async () => { await vi.advanceTimersByTimeAsync(0); });
  expect(screen.getByText("Sending")).toBeInTheDocument();
  await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
  expect(screen.getByText("Shared")).toBeInTheDocument();
  await act(async () => { await vi.advanceTimersByTimeAsync(20000); });
  expect(gateway.get).toHaveBeenCalledTimes(2);
});

it("keeps the dialog open and explains when sharing fails", async () => {
  const gateway = gatewayWith(none);
  vi.mocked(gateway.share).mockRejectedValue({ response: { data: { message: "Only an approved result can be shared" } } });
  render(<ResultSharePanel interviewId="s-1" gateway={gateway} />);
  fireEvent.click(await screen.findByRole("button", { name: "Share result" }));
  fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Send result" }));
  await waitFor(() => expect(within(screen.getByRole("dialog")).getByRole("alert")).toHaveTextContent("Only an approved result can be shared"));
});

it("previews saved content and prevents sending before approval", async () => {
  const gateway = gatewayWith({ ...none, delivery: "AFTER_APPROVAL" });
  gateway.preview = vi.fn().mockResolvedValue({ title: "Practice", criteria: [], strengths: [], improvements: [], summary: "Ready for review" });
  render(<ResultSharePanel pending interviewId="s-1" gateway={gateway} />);
  fireEvent.click(await screen.findByText("Preview candidate report"));
  expect(await screen.findByText("Ready for review")).toBeInTheDocument();
  expect(screen.queryByText("Share result")).not.toBeInTheDocument();
  expect(gateway.share).not.toHaveBeenCalled();
});

it("shows history but no share action under a disabled policy", async () => {
  const gateway = gatewayWith({ ...none, delivery: "DISABLED", history: [{ state: "REVOKED", sharedAt: null, expiresAt: null, revokedAt: null }] });
  render(<ResultSharePanel interviewId="s-1" gateway={gateway} />);
  expect(await screen.findByText("Sharing history (1)")).toBeInTheDocument();
  expect(screen.queryByText("Share result")).not.toBeInTheDocument();
});
