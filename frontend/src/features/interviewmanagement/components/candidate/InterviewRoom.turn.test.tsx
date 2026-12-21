import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { START_GRACE_MS, TURN_NOTICES } from "../../hooks/useVoiceTurn";
import type { CandidateInterview } from "../../types/interview.types";
import { InterviewRoom } from "./InterviewRoom";

vi.mock("../../hooks/useQuestionVoice", () => ({
    useQuestionVoice: () => ({ state: "idle", ready: true, autoPlay: false, interrupt: undefined }),
}));

const startRecording = vi.hoisted(() => vi.fn());

vi.mock("../../utils/recorder", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../utils/recorder")>()),
    startRecording,
}));

vi.mock("../../hooks/useMicLevel", () => ({ useMicLevel: () => .6 }));

const QUESTION = "How would you find the slowest query in a busy service?";

function interview(overrides: Partial<CandidateInterview> = {}): CandidateInterview {
    return {
        interviewId: "7d0a6a64-5e0b-4cc2-9a8b-0c1f4a3d9e21",
        status: "IN_PROGRESS",
        position: "Backend developer",
        questionCount: 3,
        answeredCount: 0,
        currentQuestion: { number: 1, text: QUESTION },
        awaitingQuestion: false,
        voiceAvailable: true,
        dictationAvailable: true,
        endsAt: null,
        silencePromptSeconds: 6,
        answerLimitSeconds: 90,
        maxQuestionRepeats: 0,
        ...overrides,
    };
}

function renderRoom(given: CandidateInterview, stream: MediaStream | null, onAnswer = vi.fn(), onTranscribe = vi.fn().mockResolvedValue({ text: "I would measure first", repeatRequested: false })) {
    render(
        <InterviewRoom
            interview={given}
            busy={false}
            problem={null}
            onAnswer={onAnswer}
            onRetryQuestion={vi.fn()}
            onFinish={vi.fn()}
            onSpeak={vi.fn()}
            onTranscribe={onTranscribe}
            stream={stream}
        />,
    );
    return onAnswer;
}

describe("InterviewRoom answering by voice", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        startRecording.mockReset();
        startRecording.mockImplementation(() => Promise.resolve({ stop: vi.fn(() => Promise.resolve(new Blob(["wav"]))), cancel: vi.fn() }));
    });
    afterEach(() => vi.useRealTimers());

    it("gives one 30-second extension to an active speaker and sends both segments once", async () => {
        const onAnswer = renderRoom(interview({ answerLimitSeconds: 120 }), {} as MediaStream);
        await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
        await act(async () => { await vi.advanceTimersByTimeAsync(120000); });
        expect(screen.getByText(/30 extra seconds/)).toBeInTheDocument();
        expect(onAnswer).not.toHaveBeenCalled();
        await act(async () => { await vi.advanceTimersByTimeAsync(31000); });
        expect(onAnswer).toHaveBeenCalledExactlyOnceWith("I would measure first I would measure first", { cutShort: true, repeats: 0 });
    });

    it("offers one extension from 30 seconds and does not add another automatically", async () => {
        const answer = renderRoom(interview({ answerLimitSeconds: 90 }), {} as MediaStream);
        await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
        await act(async () => { await vi.advanceTimersByTimeAsync(59000); });
        expect(screen.queryByRole("button", { name: "Add 30 seconds" })).toBeNull();
        await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
        fireEvent.click(screen.getByRole("button", { name: "Add 30 seconds" }));
        expect(screen.getByRole("timer")).toHaveTextContent("1:00");
        await act(async () => { await vi.advanceTimersByTimeAsync(31000); });
        expect(screen.queryByRole("button", { name: "Add 30 seconds" })).toBeNull();
        expect(answer).not.toHaveBeenCalled();
        await act(async () => { await vi.advanceTimersByTimeAsync(30000); });
        expect(answer).toHaveBeenCalledOnce();
    });

    it("keeps the full final turn and its extension when issued with a minute left", async () => {
        const answer = renderRoom(interview({
            answerLimitSeconds: 120,
            currentQuestion: { number: 2, text: "Last question", askedAt: new Date().toISOString() },
            endsAt: new Date(Date.now() + 60000).toISOString(),
        }), {} as MediaStream);
        await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
        await act(async () => { await vi.advanceTimersByTimeAsync(91000); });
        expect(screen.getByText(/Final answer/)).toBeVisible();
        fireEvent.click(screen.getByRole("button", { name: "Add 30 seconds" }));
        await act(async () => { await vi.advanceTimersByTimeAsync(31000); });
        expect(answer).not.toHaveBeenCalled();
        await act(async () => { await vi.advanceTimersByTimeAsync(30000); });
        expect(answer).toHaveBeenCalledOnce();
    });

    it("offers only the extra seconds left before the room deadline", async () => {
        renderRoom(interview({ answerLimitSeconds: 90, endsAt: new Date(Date.now() + 103000).toISOString() }), {} as MediaStream);
        await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
        await act(async () => { await vi.advanceTimersByTimeAsync(61000); });
        fireEvent.click(screen.getByRole("button", { name: "Add 12 seconds" }));
        expect(screen.getByText("Answer time left").closest('[role="timer"]')).toHaveTextContent("0:41");
    });

    it("never extends beyond the room deadline", async () => {
        const onAnswer = renderRoom(interview({ answerLimitSeconds: 90, endsAt: new Date(Date.now() + 98000).toISOString() }), {} as MediaStream);
        await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
        await act(async () => { await vi.advanceTimersByTimeAsync(90000); });
        expect(screen.getByText(/7 extra seconds/)).toBeInTheDocument();
        await act(async () => { await vi.advanceTimersByTimeAsync(6999); });
        expect(onAnswer).not.toHaveBeenCalled();
        await act(async () => { await vi.advanceTimersByTimeAsync(1); });
        expect(onAnswer).toHaveBeenCalledTimes(1);
    });

    it("ends on silence without opening another recording or submitting a blank answer", async () => {
        const onFinish = vi.fn();
        const onAnswer = vi.fn();
        render(<InterviewRoom interview={interview({ endsAt: new Date(Date.now() + 5000).toISOString() })}
            busy={false} problem={null} onFinish={onFinish} onAnswer={onAnswer} onRetryQuestion={vi.fn()}
            onSpeak={vi.fn()} stream={{} as MediaStream}
            onTranscribe={vi.fn().mockResolvedValue({ text: "", repeatRequested: false })} />);
        await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
        await act(async () => { await vi.advanceTimersByTimeAsync(4100); });
        await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
        expect(onFinish).toHaveBeenCalledTimes(1);
        expect(startRecording).toHaveBeenCalledTimes(1);
        expect(onAnswer).not.toHaveBeenCalled();
    });

    it("freezes the room clock during transcription before a capacity response", async () => {
        const onAnswer = renderRoom(interview({ endsAt: new Date(Date.now() + 10000).toISOString() }),
            {} as MediaStream, vi.fn(), vi.fn(() => new Promise(() => {})));
        await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Submit answer/ })); });
        await act(async () => { await vi.advanceTimersByTimeAsync(12000); });
        expect(screen.getByText("Paused · 0:07")).toBeInTheDocument();
        expect(onAnswer).not.toHaveBeenCalled();
    });

    it("submits the captured speech once at the room deadline even with 90 seconds per turn", async () => {
        const onAnswer = renderRoom(interview({ endsAt: new Date(Date.now() + 5000).toISOString() }), {} as MediaStream);
        await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
        expect(screen.getByText("0:04")).toBeInTheDocument();
        await act(async () => { await vi.advanceTimersByTimeAsync(4100); });
        expect(onAnswer).toHaveBeenCalledExactlyOnceWith("I would measure first", { cutShort: true, repeats: 0 });
    });

    it("answers by voice with no text box when the camera and microphone are on and dictation works", async () => {
        const onAnswer = renderRoom(interview(), {} as MediaStream);
        await act(async () => {
            await vi.advanceTimersByTimeAsync(2000);
        });

        await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
        expect(screen.getByRole("button", { name: /Submit answer/ })).toBeEnabled();
        expect(screen.queryByLabelText("Your answer")).not.toBeInTheDocument();
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: /Submit answer/ }));
        });
        expect(onAnswer).toHaveBeenCalledWith("I would measure first", { cutShort: false, repeats: 0 });
    });

    it("requires a microphone without exposing a typed answer fallback", () => {
        renderRoom(interview(), null);

        expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
        expect(screen.getByRole("alert")).toHaveTextContent("A working microphone is required");
        expect(screen.getByRole("button", { name: "Retry voice connection" })).toBeEnabled();
        expect(screen.getByRole("button", { name: /Submit answer/ })).toBeDisabled();
    });

    it("does not send an answer when no voice input is available", () => {
        const onAnswer = renderRoom(interview(), null);
        const roundButton = screen.getByRole("button", { name: /Submit answer/ });
        expect(roundButton).toBeDisabled();
        fireEvent.click(roundButton);
        expect(onAnswer).not.toHaveBeenCalled();
        expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    });

    it("keeps the stage visible and the round button disabled while busy", () => {
        render(<InterviewRoom interview={interview()} busy problem={null} onAnswer={vi.fn()} onRetryQuestion={vi.fn()} onFinish={vi.fn()} onSpeak={vi.fn()} onTranscribe={vi.fn()} />);
        expect(screen.getByLabelText("Interview stage")).toBeVisible();
        expect(screen.getByRole("button", { name: /Submit answer/ })).toBeDisabled();
    });

    it("keeps the voice orb mounted while an answer is submitted and the next question arrives", async () => {
        const given = {
            interview: interview({ avatarProvider: "SIMLI" }), busy: false, problem: null, onAnswer: vi.fn(), onRetryQuestion: vi.fn(), onFinish: vi.fn(),
            onSpeak: vi.fn(), onTranscribe: vi.fn().mockResolvedValue({ text: "My answer", repeatRequested: false }), stream: {} as MediaStream,
        };
        const { rerender } = render(<InterviewRoom {...given} />);
        const avatar = screen.getByLabelText("Audio interviewer");
        await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
        await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Submit answer/ })); });
        expect(given.onAnswer).toHaveBeenCalledWith("My answer", { cutShort: false, repeats: 0 });
        rerender(<InterviewRoom {...given} busy />);
        expect(screen.getByLabelText("Audio interviewer")).toBe(avatar);
        expect(screen.getByRole("button", { name: /Submit answer/ })).toBeDisabled();
        rerender(<InterviewRoom {...given} interview={interview({ avatarProvider: "SIMLI", answeredCount: 1, currentQuestion: { number: 2, text: "Next question" } })} />);
        await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
        expect(screen.getByLabelText("Audio interviewer")).toBe(avatar);
        await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
        expect(screen.getByRole("button", { name: /Submit answer/ })).toBeEnabled();
    });

    it("shows voice connection recovery when transcription is unavailable", () => {
        renderRoom(interview({ dictationAvailable: false }), {} as MediaStream);

        expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
        expect(screen.getByRole("alert")).toHaveTextContent("Voice processing is unavailable");
    });

    it("offers a manual voice retry with the reason if the microphone cannot record", async () => {
        startRecording.mockRejectedValueOnce(Object.assign(new Error("blocked"), { name: "NotAllowedError" }));
        renderRoom(interview(), {} as MediaStream);
        await act(async () => {
            await vi.advanceTimersByTimeAsync(2000);
        });

        expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Record answer again" })).toBeEnabled();
        expect(screen.getByRole("alert")).toHaveTextContent(TURN_NOTICES.denied);
        expect(screen.queryByRole("button", { name: /Type instead/ })).not.toBeInTheDocument();
        expect(startRecording).toHaveBeenCalledTimes(1);
    });

    it("uses the limits of the pressure level and the usual ones when there is none", async () => {
        renderRoom(interview({ answerLimitSeconds: null, silencePromptSeconds: null, maxQuestionRepeats: null }), {} as MediaStream);
        await act(async () => {
            await vi.advanceTimersByTimeAsync(START_GRACE_MS);
        });
        await act(async () => {
            await vi.advanceTimersByTimeAsync(2000);
        });

        expect(screen.getByRole("timer")).toHaveTextContent("Answer time left 1:58");
    });
});
