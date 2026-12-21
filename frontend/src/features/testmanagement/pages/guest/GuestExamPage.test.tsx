import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { guestAttemptApi, guestMonitoringApi } from "@/features/testmanagement/api/guestExam.api";
import type { GuestSession } from "@/features/testmanagement/types/guest";
import { landingState } from "@/features/testmanagement/utils/guestExam.utils";
import { guestNow, readGuestSession } from "@/features/testmanagement/utils/guestSession";
import GuestExamPage from "./GuestExamPage";

const runnerProps = vi.hoisted(() => [] as Array<Record<string, unknown>>);
vi.mock("@/features/testmanagement/components/AttemptRunner", () => ({
  default: (props: Record<string, unknown>) => {
    runnerProps.push(props);
    return null;
  },
}));
vi.mock("@/features/testmanagement/utils/guestSession", () => ({
  guestNow: vi.fn(), readGuestSession: vi.fn(), updateGuestSession: vi.fn(),
}));

const cutoff = "2026-11-01T09:15:00Z";
const session: GuestSession = {
  accessToken: "test-token", accessTokenExpiresAt: "2026-11-01T11:00:00Z",
  serverTime: "2026-11-01T09:10:00Z", assessmentId: "assessment-1",
  assessmentTitle: "Late entry exam", candidateName: "Candidate", durationMinutes: 30,
  startsAt: "2026-11-01T09:00:00Z", endsAt: "2026-11-01T10:00:00Z",
  newAttemptClosesAt: cutoff, phase: "ONGOING", maxAttempts: 2,
  attemptsUsed: 0, attemptInProgress: false, clockOffsetMs: 0,
};

describe("Late entry on the guest landing page", () => {
  beforeEach(() => {
    vi.mocked(readGuestSession).mockReturnValue({ ...session });
    vi.mocked(guestNow).mockReturnValue(Date.parse(cutoff));
  });
  afterEach(cleanup);

  it("allows a new attempt before the cutoff and blocks it at and after the cutoff", () => {
    expect(landingState(session, Date.parse(cutoff) - 1)).toBe("ready");
    expect(landingState(session, Date.parse(cutoff))).toBe("late");
    expect(landingState(session, Date.parse(cutoff) + 1)).toBe("late");
  });

  it("allows resume after the late-entry cutoff but keeps the session closing time", () => {
    const running = { ...session, attemptInProgress: true, attemptsUsed: 1 };
    expect(landingState(running, Date.parse(cutoff) + 1)).toBe("resume");
    expect(landingState(running, Date.parse(session.endsAt!))).toBe("ended");
  });

  it("keeps attempt limits and the session start check", () => {
    expect(landingState({ ...session, attemptsUsed: 2 }, Date.parse(cutoff))).toBe("completed");
    expect(landingState(session, Date.parse(session.startsAt!) - 1)).toBe("upcoming");
  });

  it("accepts sessions without a cutoff, including sessions saved before this field existed", () => {
    expect(landingState({ ...session, newAttemptClosesAt: null }, Date.parse(cutoff))).toBe("ready");
    expect(landingState({ ...session, newAttemptClosesAt: undefined }, Date.parse(cutoff))).toBe("ready");
  });

  it("shows the deadline and disables beginning a new attempt when it has passed", () => {
    render(<GuestExamPage />);
    expect(screen.getByText("New attempts")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("The deadline for starting a new attempt has passed.");
    expect(screen.getByRole("button", { name: "Begin Assessment" })).toBeDisabled();
  });

  it("keeps the resume button enabled after the cutoff", () => {
    vi.mocked(readGuestSession).mockReturnValue({ ...session, attemptInProgress: true, attemptsUsed: 1 });
    render(<GuestExamPage />);
    expect(screen.getByRole("button", { name: "Resume Assessment" })).toBeEnabled();
    expect(screen.queryByText("The deadline for starting a new attempt has passed.")).not.toBeInTheDocument();
  });

  it("runs the exam with the guest clients for answers and for monitoring", () => {
    runnerProps.length = 0;
    vi.mocked(readGuestSession).mockReturnValue({ ...session, attemptInProgress: true, attemptsUsed: 1 });
    render(<GuestExamPage />);
    fireEvent.click(screen.getByRole("button", { name: "Resume Assessment" }));
    expect(runnerProps).not.toHaveLength(0);
    expect(runnerProps.at(-1)?.api).toBe(guestAttemptApi);
    expect(runnerProps.at(-1)?.monitoringApi).toBe(guestMonitoringApi);
  });

  it("explains that a session without a start time has no late-entry restriction", () => {
    vi.mocked(readGuestSession).mockReturnValue({ ...session, startsAt: null, newAttemptClosesAt: session.endsAt });
    render(<GuestExamPage />);
    expect(screen.getByText(/This session has no fixed start time/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Begin Assessment" })).toBeInTheDocument();
    expect(screen.queryByText("The deadline for starting a new attempt has passed.")).not.toBeInTheDocument();
  });
});
