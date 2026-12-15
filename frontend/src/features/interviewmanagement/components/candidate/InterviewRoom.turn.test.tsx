import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { START_GRACE_MS } from "../../hooks/useVoiceTurn";
import type { CandidateInterview } from "../../types/interview.types";
import { InterviewRoom } from "./InterviewRoom";

const startRecording = vi.hoisted(() => vi.fn());

vi.mock("../../utils/recorder", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../utils/recorder")>()),
    startRecording,
}));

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
        voiceAvailable: false,
        dictationAvailable: true,
        endsAt: null,
        silencePromptSeconds: 6,
        answerLimitSeconds: 90,
        maxQuestionRepeats: 0,
        ...overrides,
    };
}

function renderRoom(given: CandidateInterview, stream: MediaStream | null, onAnswer = vi.fn()) {
    render(
        <InterviewRoom
            interview={given}
            busy={false}
            problem={null}
            onAnswer={onAnswer}
            onRetryQuestion={vi.fn()}
            onFinish={vi.fn()}
            onSpeak={vi.fn()}
            onTranscribe={vi.fn().mockResolvedValue("I would measure first")}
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

    it("answers by voice with no text box when the camera and microphone are on and dictation works", async () => {
        renderRoom(interview(), {} as MediaStream);
        await act(async () => {
            await vi.advanceTimersByTimeAsync(1000);
        });

        expect(screen.getByRole("button", { name: /I am done answering/ })).toBeInTheDocument();
        expect(screen.queryByLabelText("Your answer")).not.toBeInTheDocument();
    });

    it("keeps the typed answer when there is no microphone stream or no dictation", () => {
        renderRoom(interview(), null);

        expect(screen.getByLabelText("Your answer")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /I am done answering/ })).not.toBeInTheDocument();
    });

    it("keeps the typed answer when dictation is not available even with a stream", () => {
        renderRoom(interview({ dictationAvailable: false }), {} as MediaStream);

        expect(screen.getByLabelText("Your answer")).toBeInTheDocument();
    });

    it("shows the text box with the reason when the candidate chooses to type", async () => {
        renderRoom(interview(), {} as MediaStream);
        await act(async () => {
            await vi.advanceTimersByTimeAsync(1000);
        });

        fireEvent.click(screen.getByRole("button", { name: /Type instead/ }));

        expect(screen.getByLabelText("Your answer")).toBeInTheDocument();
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
