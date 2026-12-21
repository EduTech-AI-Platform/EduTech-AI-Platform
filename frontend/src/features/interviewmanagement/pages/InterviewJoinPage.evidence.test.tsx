import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import InterviewJoinPage from "./InterviewJoinPage";

const state = vi.hoisted(() => ({
    recording: { phase: "recording", lostParts: false, stream: null, setup: {}, flushForHandoff: vi.fn(), begin: vi.fn(), stopAndFlush: vi.fn(), complete: vi.fn(), release: vi.fn(), prepare: vi.fn() },
    session: { interview: { status: "IN_PROGRESS", consent: { recordAudio: true, recordVideo: true } }, accessToken: "access", sendAnswer: vi.fn(), finishEarly: vi.fn(), busy: false },
}));
vi.mock("../hooks/useSessionRecording", () => ({ useSessionRecording: () => state.recording }));
vi.mock("../hooks/useCandidateSession", () => ({ useCandidateSession: () => state.session }));
vi.mock("../components/candidate/InterviewRoom", () => ({ InterviewRoom: ({ onAnswer, onFinish, busy }: { onAnswer: (text: string) => void; onFinish: () => void; busy: boolean }) => <><button disabled={busy} onClick={() => onAnswer("My saved answer")}>Send answer</button><button disabled={busy} onClick={onFinish}>Finish</button></> }));

beforeEach(() => {
    vi.clearAllMocks();
    state.recording.flushForHandoff.mockResolvedValue(undefined);
    state.recording.begin.mockResolvedValue(true);
    state.recording.complete.mockResolvedValue(undefined);
    state.session.sendAnswer.mockImplementation(async (_text, _meta, beforeStore) => beforeStore({ status: "IN_PROGRESS" }));
    state.session.finishEarly.mockResolvedValue(undefined);
});
function open() { render(<MemoryRouter><InterviewJoinPage /></MemoryRouter>); }

describe("recording evidence handoff", () => {
    it("blocks answer submission until failed evidence is retried and preserves the submitted text", async () => {
        state.recording.flushForHandoff.mockRejectedValueOnce(new Error("offline"));
        open();
        fireEvent.click(screen.getByText("Send answer"));
        const retry = await screen.findByRole("button", { name: "Retry recording upload" });
        expect(state.session.sendAnswer).not.toHaveBeenCalled();
        expect(screen.getByText("Send answer")).toBeDisabled();
        fireEvent.click(retry);
        await waitFor(() => expect(state.session.sendAnswer).toHaveBeenCalledWith("My saved answer", undefined, expect.any(Function)));
        expect(state.recording.begin).toHaveBeenCalledOnce();
        await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    });

    it("discards only the post-barrier tail after a terminal answer", async () => {
        state.session.sendAnswer.mockImplementation(async (_text, _meta, beforeStore) => beforeStore({ status: "REPORTING" }));
        open();
        fireEvent.click(screen.getByText("Send answer"));
        await waitFor(() => expect(state.recording.complete).toHaveBeenCalledOnce());
        expect(state.recording.flushForHandoff).toHaveBeenCalledOnce();
        expect(state.recording.begin).not.toHaveBeenCalled();
    });

    it("retries only recording after the server saved an answer but local upload resume failed", async () => {
        state.recording.begin.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
        open();
        fireEvent.click(screen.getByText("Send answer"));
        fireEvent.click(await screen.findByRole("button", { name: "Retry recording upload" }));
        await waitFor(() => expect(state.recording.begin).toHaveBeenCalledTimes(2));
        expect(state.session.sendAnswer).toHaveBeenCalledOnce();
        await waitFor(() => expect(screen.getByText("Send answer")).toBeEnabled());
    });

    it("resumes uploading if the finish request failed", async () => {
        state.session.finishEarly.mockRejectedValueOnce(new Error("request failed"));
        open();
        fireEvent.click(screen.getByText("Finish"));
        await waitFor(() => expect(state.recording.begin).toHaveBeenCalledOnce());
        expect(state.recording.complete).not.toHaveBeenCalled();
        expect(screen.getByText("Finish")).toBeEnabled();
    });
});
