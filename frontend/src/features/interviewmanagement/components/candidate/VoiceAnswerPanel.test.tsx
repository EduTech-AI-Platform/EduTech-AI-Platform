import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HTTP } from "../../api/interview.errors";
import { InterviewApiError } from "../../api/interview.errors";
import { TURN_NOTICES, START_GRACE_MS } from "../../hooks/useVoiceTurn";
import { startRecording } from "../../utils/recorder";
import { VoiceAnswerPanel } from "./VoiceAnswerPanel";

vi.mock("../../utils/recorder", () => ({
    startRecording: vi.fn(),
    RECORDING_ERRORS: { denied: "NotAllowedError", missing: "NotFoundError", unsupported: "NotSupportedError" },
}));

const LIMITS = { silencePromptSeconds: 8, answerLimitSeconds: 30, maxRepeats: 1 };
const SPOKEN = "I would measure the query first";

function recorder() {
    return { stop: vi.fn().mockResolvedValue(new Blob(["voice"])), cancel: vi.fn() };
}

function props(overrides: Partial<Parameters<typeof VoiceAnswerPanel>[0]> = {}) {
    return {
        reading: false,
        readingExpected: false,
        canHear: true,
        level: 0,
        limits: LIMITS,
        transcribe: vi.fn().mockResolvedValue(SPOKEN),
        onSubmit: vi.fn(),
        onRepeat: vi.fn(),
        onFallback: vi.fn(),
        ...overrides,
    };
}

async function seconds(count: number) {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(count * 1000);
    });
}

describe("VoiceAnswerPanel", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.mocked(startRecording).mockReset();
        vi.mocked(startRecording).mockImplementation(() => Promise.resolve(recorder()));
    });
    afterEach(() => vi.useRealTimers());

    it("waits while the interviewer reads the question and listens once it is read", async () => {
        const { rerender } = render(<VoiceAnswerPanel {...props({ reading: true, readingExpected: true })} />);
        await seconds(1);
        expect(startRecording).not.toHaveBeenCalled();
        expect(screen.getByRole("status")).toHaveTextContent("asking the question");

        rerender(<VoiceAnswerPanel {...props({ reading: false, readingExpected: true })} />);
        await seconds(1);

        expect(startRecording).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("status")).toHaveTextContent("Listening");
    });

    it("listens after a short wait when the question was never read out", async () => {
        render(<VoiceAnswerPanel {...props({ readingExpected: true })} />);
        await seconds(1);
        expect(startRecording).not.toHaveBeenCalled();

        await act(async () => {
            await vi.advanceTimersByTimeAsync(START_GRACE_MS);
        });

        expect(startRecording).toHaveBeenCalledTimes(1);
    });

    it("only offers the done button once the candidate has spoken, then sends the written answer", async () => {
        const given = props();
        const { rerender } = render(<VoiceAnswerPanel {...given} />);
        await seconds(2);
        expect(screen.getByRole("button", { name: /I am done answering/ })).toBeDisabled();

        rerender(<VoiceAnswerPanel {...given} level={0.6} />);
        await seconds(1);
        const done = screen.getByRole("button", { name: /I am done answering/ });
        expect(done).toBeEnabled();

        await act(async () => {
            fireEvent.click(done);
        });
        await seconds(0);

        expect(given.transcribe).toHaveBeenCalledTimes(1);
        expect(given.onSubmit).toHaveBeenCalledWith(SPOKEN, { cutShort: false, repeats: 0 });
    });

    it("prompts after a silence but never ends the answer by itself", async () => {
        const given = props();
        render(<VoiceAnswerPanel {...given} />);
        await seconds(1);
        await seconds(LIMITS.silencePromptSeconds - 2);
        expect(screen.queryByText(/I did not hear anything/)).not.toBeInTheDocument();

        await seconds(2);

        expect(screen.getByRole("alert")).toHaveTextContent("I did not hear anything. Do you want me to repeat the question?");
        expect(given.onSubmit).not.toHaveBeenCalled();
    });

    it("cuts the answer at the limit and says so", async () => {
        const given = props({ level: 0.6 });
        render(<VoiceAnswerPanel {...given} />);
        await seconds(1);

        await seconds(LIMITS.answerLimitSeconds + 1);

        expect(given.onSubmit).toHaveBeenCalledWith(SPOKEN, { cutShort: true, repeats: 0 });
    });

    it("lets the question be repeated only as often as the level allows and counts it", async () => {
        const given = props({ readingExpected: true, reading: false, level: 0.6 });
        render(<VoiceAnswerPanel {...given} />);
        await seconds(START_GRACE_MS / 1000 + 1);
        const repeat = screen.getByRole("button", { name: /Repeat the question \(1 left\)/ });

        fireEvent.click(repeat);

        expect(given.onRepeat).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("button", { name: /Repeat the question \(0 left\)/ })).toBeDisabled();
    });

    it("sends the number of repeats with the answer", async () => {
        const given = props({ readingExpected: true, level: 0.6 });
        const { rerender } = render(<VoiceAnswerPanel {...given} />);
        await seconds(START_GRACE_MS / 1000 + 1);
        fireEvent.click(screen.getByRole("button", { name: /Repeat the question/ }));
        rerender(<VoiceAnswerPanel {...given} reading />);
        await seconds(1);
        rerender(<VoiceAnswerPanel {...given} reading={false} />);
        await seconds(3);

        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: /I am done answering/ }));
        });
        await seconds(0);

        expect(given.onSubmit).toHaveBeenCalledWith(SPOKEN, { cutShort: false, repeats: 1 });
    });

    it("asks the candidate to speak again when nothing was heard and goes on listening", async () => {
        const given = props({ level: 0.6, transcribe: vi.fn().mockResolvedValue("  ") });
        render(<VoiceAnswerPanel {...given} />);
        await seconds(1);
        await seconds(3);

        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: /I am done answering/ }));
        });
        await seconds(1);

        expect(given.onSubmit).not.toHaveBeenCalled();
        expect(screen.getByText(TURN_NOTICES.nothingHeard)).toBeInTheDocument();
        expect(startRecording).toHaveBeenCalledTimes(2);
    });

    it("falls back to typing when the voice cannot be turned into text", async () => {
        const given = props({
            level: 0.6,
            transcribe: vi.fn().mockRejectedValue(new InterviewApiError(HTTP.unavailable, "down")),
        });
        render(<VoiceAnswerPanel {...given} />);
        await seconds(1);
        await seconds(3);

        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: /I am done answering/ }));
        });
        await seconds(0);

        expect(given.onFallback).toHaveBeenCalledWith(TURN_NOTICES.unavailable);
        expect(given.onSubmit).not.toHaveBeenCalled();
    });

    it("falls back to typing when the microphone cannot be opened", async () => {
        vi.mocked(startRecording).mockRejectedValue(Object.assign(new Error("blocked"), { name: "NotAllowedError" }));
        const given = props();

        render(<VoiceAnswerPanel {...given} />);
        await seconds(1);

        expect(given.onFallback).toHaveBeenCalledWith(TURN_NOTICES.denied);
    });

    it("lets the candidate choose to type", () => {
        const given = props();
        render(<VoiceAnswerPanel {...given} />);

        fireEvent.click(screen.getByRole("button", { name: /Type instead/ }));

        expect(given.onFallback).toHaveBeenCalledWith("");
    });
});
