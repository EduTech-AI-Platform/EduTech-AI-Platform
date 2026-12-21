import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HTTP, InterviewApiError } from "../../api/interview.errors";
import { TURN_NOTICES } from "../../hooks/useVoiceTurn";
import type { CandidateInterview } from "../../types/interview.types";
import { InterviewRoom } from "./InterviewRoom";

vi.mock("../../hooks/useQuestionVoice", () => ({
    useQuestionVoice: () => ({ state: "idle", ready: true, autoPlay: false, interrupt: undefined }),
}));

const startRecording = vi.hoisted(() => vi.fn());
vi.mock("../../utils/recorder", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../utils/recorder")>()), startRecording,
}));
vi.mock("../../hooks/useMicLevel", () => ({ useMicLevel: () => .6 }));

const SPOKEN = "I would measure the query first";
const RECORDED = new Blob(["wav"], { type: "audio/wav" });
const stream = {} as MediaStream;
const interview: CandidateInterview = {
    interviewId: "7d0a6a64-5e0b-4cc2-9a8b-0c1f4a3d9e21", status: "IN_PROGRESS", position: "Backend developer",
    questionCount: 3, answeredCount: 0, currentQuestion: { number: 1, text: "Describe your approach" },
    awaitingQuestion: false, voiceAvailable: true, dictationAvailable: true,
};
const said = (text = SPOKEN) => ({ text, repeatRequested: false });
const recorder = () => ({ stop: vi.fn(async () => RECORDED), cancel: vi.fn() });

function show(overrides: Partial<Parameters<typeof InterviewRoom>[0]> = {}) {
    const given = {
        interview, busy: false, problem: null, onAnswer: vi.fn(), onRetryQuestion: vi.fn(), onFinish: vi.fn(),
        onSpeak: vi.fn(), onTranscribe: vi.fn(async () => said()), onChangeDevices: vi.fn(), stream,
        ...overrides,
    };
    return { given, ...render(<InterviewRoom {...given} />) };
}
async function advance(seconds = 1) {
    await act(async () => { await vi.advanceTimersByTimeAsync(seconds * 1000); });
}
async function submit() {
    await advance(1);
    expect(screen.getByRole("button", { name: "Submit answer" })).toBeEnabled();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Submit answer" })); });
}
function expectVoiceOnly() {
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByText("Your answer")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Type answer|Type instead|Dictate/ })).not.toBeInTheDocument();
}

describe("InterviewRoom voice-only recovery", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        startRecording.mockReset();
        startRecording.mockResolvedValue(recorder());
    });
    afterEach(() => vi.useRealTimers());

    it("requires a microphone and offers device checks without opening an editor", () => {
        const { given } = show({ stream: null });
        expectVoiceOnly();
        expect(startRecording).not.toHaveBeenCalled();
        expect(screen.getByRole("button", { name: "Submit answer" })).toBeDisabled();
        fireEvent.click(screen.getByRole("button", { name: "Check devices" }));
        expect(given.onChangeDevices).toHaveBeenCalledOnce();
    });

    it("refreshes voice availability only when requested and never submits typed input", async () => {
        const { given } = show({ interview: { ...interview, dictationAvailable: false } });
        expectVoiceOnly();
        await advance(10);
        expect(given.onRetryQuestion).not.toHaveBeenCalled();
        expect(startRecording).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole("button", { name: "Retry voice connection" }));
        expect(given.onRetryQuestion).toHaveBeenCalledOnce();
        expect(given.onAnswer).not.toHaveBeenCalled();
    });

    it("submits recognized speech internally without rendering or editing its words", async () => {
        const { given } = show();
        await advance(2);
        await submit();
        expectVoiceOnly();
        expect(screen.queryByText(SPOKEN)).not.toBeInTheDocument();
        expect(given.onTranscribe).toHaveBeenCalledWith(RECORDED);
        expect(given.onAnswer).toHaveBeenCalledWith(SPOKEN, { cutShort: false, repeats: 0 });
    });

    it.each([HTTP.unavailable, HTTP.tooManyRequests])("retains recorded audio on status %i until a manual retry succeeds", async (status) => {
        const transcribe = vi.fn().mockRejectedValueOnce(new InterviewApiError(status, "unavailable")).mockResolvedValue(said());
        const { given } = show({ onTranscribe: transcribe });
        await advance(2);
        await submit();
        expectVoiceOnly();
        expect(given.onAnswer).not.toHaveBeenCalled();
        await advance(10);
        expect(transcribe).toHaveBeenCalledOnce();
        await act(async () => fireEvent.click(screen.getByRole("button", { name: status === HTTP.tooManyRequests ? "Retry voice processing" : "Retry transcription" })));
        expect(transcribe).toHaveBeenCalledTimes(2);
        expect(transcribe.mock.calls[1][0]).toBe(RECORDED);
        expect(given.onAnswer).toHaveBeenCalledWith(SPOKEN, { cutShort: false, repeats: 0 });
    });

    it("keeps denied microphone access actionable without an automatic recording loop", async () => {
        startRecording.mockRejectedValueOnce(Object.assign(new Error("blocked"), { name: "NotAllowedError" }));
        const { given } = show();
        await advance(1);
        expectVoiceOnly();
        expect(screen.getByText(TURN_NOTICES.denied)).toBeInTheDocument();
        await advance(10);
        expect(startRecording).toHaveBeenCalledOnce();
        startRecording.mockResolvedValueOnce(recorder());
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Record answer again" })));
        await advance(2);
        await submit();
        expect(given.onAnswer).toHaveBeenCalledWith(SPOKEN, { cutShort: false, repeats: 0 });
    });

    it("allows leaving explicitly when voice cannot be restored", () => {
        const { given } = show({ stream: null });
        fireEvent.click(screen.getByRole("button", { name: "Leave interview" }));
        const confirmation = screen.getByRole("alertdialog", { name: "Leave interview confirmation" });
        expect(given.onFinish).not.toHaveBeenCalled();
        fireEvent.click(within(confirmation).getByRole("button", { name: "Leave interview" }));
        expect(given.onFinish).toHaveBeenCalledOnce();
    });

    it("cancels an unfinished voice recording when the room is unmounted", async () => {
        const active = recorder();
        startRecording.mockResolvedValueOnce(active);
        const { unmount } = show();
        await advance(1);
        unmount();
        expect(active.cancel).toHaveBeenCalledOnce();
    });
});
