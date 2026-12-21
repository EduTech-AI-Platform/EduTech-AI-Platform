import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import InterviewJoinPage from "./InterviewJoinPage";

const state = vi.hoisted(() => ({
    session: { accessToken: "accepted-token", preview: null, interview: {
        status: "IN_PROGRESS", consent: { recordAudio: true, recordVideo: false },
    }, invalid: false, loading: false, networkBlocked: true, retryLoad: vi.fn() },
    recording: { phase: "recording", networkBlocked: false, lostParts: false, clearNetworkBlock: vi.fn(), flushForHandoff: vi.fn(), begin: vi.fn(), stopForTerminal: vi.fn(), release: vi.fn() },
}));
vi.mock("../hooks/useCandidateSession", () => ({ useCandidateSession: () => state.session }));
vi.mock("../hooks/useSessionRecording", () => ({ useSessionRecording: () => state.recording }));
vi.mock("../components/candidate/InterviewRoom", () => ({ InterviewRoom: () => <p>Interview room</p> }));

beforeEach(() => {
    vi.clearAllMocks();
    state.session.networkBlocked = true;
    state.session.interview = { status: "IN_PROGRESS", consent: { recordAudio: true, recordVideo: false } };
    state.recording.phase = "recording";
    state.recording.networkBlocked = false;
    state.recording.lostParts = false;
    state.recording.flushForHandoff.mockResolvedValue(undefined);
    state.recording.begin.mockResolvedValue(true);
    state.recording.stopForTerminal.mockResolvedValue(true);
    state.recording.clearNetworkBlock.mockImplementation(() => { state.recording.networkBlocked = false; });
    state.session.retryLoad.mockImplementation(async () => {
        state.session.networkBlocked = false;
        return state.session.interview;
    });
});

it("flushes pending uploads and resumes capture before reopening the interview after a network block", async () => {
    const order: string[] = [];
    state.recording.flushForHandoff.mockImplementation(async () => { order.push("flush"); });
    state.recording.begin.mockImplementation(async () => { order.push("resume"); return true; });
    state.session.retryLoad.mockImplementation(() => { order.push("reload"); state.session.networkBlocked = false; return state.session.interview; });
    render(<MemoryRouter><InterviewJoinPage /></MemoryRouter>);
    await screen.findByRole("heading", { name: "This network is not allowed" });
    order.length = 0;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText("Interview room");
    expect(order).toEqual(["reload", "flush", "resume"]);
    expect(state.recording.begin).toHaveBeenCalledWith({ audio: true, video: false });
    expect(state.recording.release).not.toHaveBeenCalled();
    expect(state.recording.clearNetworkBlock).toHaveBeenCalledTimes(1);
});

it("keeps the network recovery screen and pending recorder when uploads still fail", async () => {
    state.recording.flushForHandoff.mockRejectedValue(new Error("Network still denied"));
    render(<MemoryRouter><InterviewJoinPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    await waitFor(() => expect(state.recording.flushForHandoff).toHaveBeenCalledTimes(2));
    expect(state.session.retryLoad).toHaveBeenCalledTimes(1);
    expect(state.recording.begin).not.toHaveBeenCalled();
    expect(state.recording.release).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "This network is not allowed" })).toBeInTheDocument();
});

it("keeps a media-only recovery latched while resume is pending or returns false", async () => {
    state.session.networkBlocked = false;
    state.recording.networkBlocked = true;
    state.recording.flushForHandoff.mockImplementation(async () => { state.recording.networkBlocked = false; });
    let finishResume!: (saved: boolean) => void;
    state.recording.begin.mockImplementation(() => new Promise<boolean>((resolve) => { finishResume = resolve; }));
    render(<MemoryRouter><InterviewJoinPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    await waitFor(() => expect(state.recording.begin).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Interview room")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Recovering..." })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Recovering..." }));
    expect(state.session.retryLoad).toHaveBeenCalledTimes(1);
    await act(async () => { finishResume(false); });
    expect(screen.getByRole("heading", { name: "This network is not allowed" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Recording could not resume");
    expect(state.recording.clearNetworkBlock).not.toHaveBeenCalled();
    state.recording.begin.mockResolvedValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText("Interview room");
    expect(state.recording.release).not.toHaveBeenCalled();
});

it("reloads terminal state before late uploads and retains unsaved recording instead of a permanent network block", async () => {
    state.session.networkBlocked = false;
    state.recording.networkBlocked = true;
    state.recording.lostParts = true;
    state.session.retryLoad.mockImplementation(async () => {
        state.session.interview = { ...state.session.interview, status: "REPORTING" };
        return state.session.interview;
    });
    state.recording.stopForTerminal.mockImplementation(async () => {
        state.recording.phase = "idle";
        return false;
    });
    render(<MemoryRouter><InterviewJoinPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    await screen.findByRole("heading", { name: "This interview has ended with unsaved recording" });
    expect(screen.queryByRole("heading", { name: "This network is not allowed" })).not.toBeInTheDocument();
    expect(screen.queryByText(/You can close this page/)).not.toBeInTheDocument();
    expect(screen.getByText(/They are still held in this tab/)).toBeInTheDocument();
    expect(state.recording.stopForTerminal).toHaveBeenCalled();
    expect(state.recording.flushForHandoff).toHaveBeenCalledTimes(1);
    expect(state.recording.begin).not.toHaveBeenCalled();
    expect(state.recording.release).not.toHaveBeenCalled();
});
