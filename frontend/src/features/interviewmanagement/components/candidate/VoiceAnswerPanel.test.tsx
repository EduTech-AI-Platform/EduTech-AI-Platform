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

function said(text: string, repeatRequested = false) {
    return { text, repeatRequested };
}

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
        transcribe: vi.fn().mockResolvedValue(said(SPOKEN)),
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
        expect(screen.getByRole("status")).toHaveTextContent("Interviewer speaking");
        expect(screen.getByRole("button", { name: /Submit answer/ })).toBeDisabled();

        rerender(<VoiceAnswerPanel {...props({ reading: false, readingExpected: true })} />);
        await seconds(1);

        expect(startRecording).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("status")).toHaveTextContent("Your turn");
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

    it.each([0, 0.02])("allows submission with interruption enabled and low microphone level %s", async (level) => {
        const given = props({ level, onInterrupt: vi.fn() });
        render(<VoiceAnswerPanel {...given} />);
        await seconds(2);
        expect(screen.getByRole("button", { name: /Submit answer/ })).toBeEnabled();

        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: /Submit answer/ }));
        });

        expect(given.onSubmit).toHaveBeenCalledWith(SPOKEN, { cutShort: false, repeats: 0 });
    });

    it("starts saving evidence while transcription is pending and forwards a failed upload", async () => {
        let resolve!: (value: ReturnType<typeof said>) => void;
        const prepareRecording = vi.fn().mockRejectedValue(new Error("upload unavailable"));
        const transcribe = vi.fn(() => new Promise<ReturnType<typeof said>>(done => { resolve = done; }));
        const onSubmit = vi.fn();
        render(<VoiceAnswerPanel {...props({ prepareRecording, transcribe, onSubmit })} />);
        await seconds(2);
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Submit answer/ })); });
        expect(prepareRecording).toHaveBeenCalledOnce();
        expect(transcribe).toHaveBeenCalledOnce();
        expect(onSubmit).not.toHaveBeenCalled();
        await act(async () => resolve(said(SPOKEN)));
        expect(onSubmit).toHaveBeenCalledOnce();
        await expect(onSubmit.mock.calls[0][2]).resolves.toBe(false);
    });

    it("keeps submission disabled until the recorder is ready", async () => {
        let ready!: (value: ReturnType<typeof recorder>) => void;
        vi.mocked(startRecording).mockImplementation(() => new Promise((resolve) => { ready = resolve; }));
        render(<VoiceAnswerPanel {...props()} />);
        await seconds(1);

        expect(screen.getByRole("button", { name: /Submit answer/ })).toBeDisabled();
        await act(async () => ready(recorder()));
        expect(screen.getByRole("button", { name: /Submit answer/ })).toBeEnabled();
    });

    it("shows the full answer countdown prominently as soon as listening starts with input feedback in the call controls", async () => {
        render(<VoiceAnswerPanel {...props()} />);
        await seconds(0);
        const timer = screen.getByRole("timer");
        expect(timer).toHaveTextContent("Answer time left 0:30");
        expect(timer).toHaveClass("border-sky-200", "bg-sky-50");
        expect(screen.getByText("0:30")).toHaveClass("text-2xl", "font-bold", "tabular-nums");
        expect(screen.getByRole("meter", { name: "Microphone input level" })).toBeInTheDocument();
        expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    it("highlights the remaining answer time near the limit without blinking", async () => {
        render(<VoiceAnswerPanel {...props()} />);
        await seconds(0);
        await seconds(25);
        expect(screen.getByRole("timer")).toHaveTextContent("Answer time left 0:05");
        expect(screen.getByRole("timer")).toHaveClass("border-amber-400", "bg-amber-50");
        expect(screen.getByText("0:05")).not.toHaveClass("animate-pulse");
    });

    it("shows the voice level and prevents duplicate submissions while transcribing", async () => {
        let resolveTranscription!: (value: ReturnType<typeof said>) => void;
        const stream = { getAudioTracks: () => [{ enabled: true }] } as unknown as MediaStream;
        const given = props({ stream, transcribe: vi.fn(() => new Promise<ReturnType<typeof said>>((resolve) => { resolveTranscription = resolve; })) });
        const { rerender } = render(<VoiceAnswerPanel {...given} />);
        await seconds(2);

        rerender(<VoiceAnswerPanel {...given} level={0.6} />);
        await seconds(1);
        const done = screen.getByRole("button", { name: /Submit answer/ });
        expect(done).toBeEnabled();
        expect(screen.getByRole("button", { name: "Mute microphone" }).style.getPropertyValue("--voice-scale")).toBe("1.27");

        await act(async () => {
            fireEvent.click(done);
        });
        await seconds(0);

        expect(given.transcribe).toHaveBeenCalledTimes(1);
        expect(done).toBeDisabled();
        fireEvent.click(done);
        expect(given.transcribe).toHaveBeenCalledTimes(1);
        await act(async () => resolveTranscription(said(SPOKEN)));
        expect(given.onSubmit).toHaveBeenCalledWith(SPOKEN, { cutShort: false, repeats: 0 });
    });

    it("shows the existing camera stream without requesting another device", () => {
        const stream = { getVideoTracks: () => [{}] } as unknown as MediaStream;
        const { unmount } = render(<VoiceAnswerPanel {...props({ stream })} />);
        const video = screen.getByLabelText("Your camera") as HTMLVideoElement;
        expect(video.srcObject).toBe(stream);
        unmount();
        expect(video.srcObject).toBeNull();
    });

    it("prompts after a silence but never ends the answer by itself", async () => {
        const given = props();
        render(<VoiceAnswerPanel {...given} />);
        await seconds(1);
        await seconds(LIMITS.silencePromptSeconds - 2);
        expect(screen.queryByText(/I did not hear anything/)).not.toBeInTheDocument();

        await seconds(2);

        expect(screen.getByRole("alert")).toHaveTextContent("I did not hear anything. Say so if you want me to repeat the question.");
        expect(given.onSubmit).not.toHaveBeenCalled();
    });

    it("does not extend a silent turn", async () => {
        const given = props({ level: 0, limits: { ...LIMITS, extensionSeconds: 30 } });
        render(<VoiceAnswerPanel {...given} />);
        await seconds(1);
        await seconds(LIMITS.answerLimitSeconds + 1);
        expect(given.onSubmit).toHaveBeenCalledTimes(1);
        expect(screen.queryByText(/extra seconds/)).not.toBeInTheDocument();
    });

    it("cuts the answer at the limit and says so", async () => {
        const given = props({ level: 0.6 });
        render(<VoiceAnswerPanel {...given} />);
        await seconds(1);

        await seconds(LIMITS.answerLimitSeconds + 1);

        expect(given.onSubmit).toHaveBeenCalledWith(SPOKEN, { cutShort: true, repeats: 0 });
    });

    it("has no button to repeat the question: the candidate has to ask for it", () => {
        render(<VoiceAnswerPanel {...props({ readingExpected: true })} />);

        expect(screen.queryByRole("button", { name: /Repeat/ })).not.toBeInTheDocument();
        expect(screen.queryByText(/Say "Could you repeat the question\?"/)).not.toBeInTheDocument();
    });

    async function askToRepeat(given: ReturnType<typeof props>, rerender: (ui: React.ReactElement) => void) {
        await seconds(START_GRACE_MS / 1000 + 1);
        rerender(<VoiceAnswerPanel {...given} level={0.6} />);
        await seconds(3);
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: /Submit answer/ }));
        });
        await seconds(1);
    }

    it("reads the question again when the candidate asks for it aloud, counts it and does not take it as the answer", async () => {
        const given = props({
            readingExpected: true,
            transcribe: vi.fn().mockResolvedValue(said("Could you repeat the question?", true)),
        });
        const { rerender } = render(<VoiceAnswerPanel {...given} />);

        await askToRepeat(given, rerender);

        expect(given.onRepeat).toHaveBeenCalledTimes(1);
        expect(given.onSubmit).not.toHaveBeenCalled();
        expect(screen.queryByText("The question cannot be repeated again.")).not.toBeInTheDocument();
    });

    it("tells the candidate when the question cannot be repeated any more and goes on listening", async () => {
        const given = props({
            readingExpected: true,
            limits: { ...LIMITS, maxRepeats: 0 },
            transcribe: vi.fn().mockResolvedValue(said("Could you repeat the question?", true)),
        });
        const { rerender } = render(<VoiceAnswerPanel {...given} />);

        await askToRepeat(given, rerender);

        expect(given.onRepeat).not.toHaveBeenCalled();
        expect(given.onSubmit).not.toHaveBeenCalled();
        expect(screen.getAllByText(/The question cannot be repeated again. Answer as best you can./)).toHaveLength(1);
        expect(startRecording).toHaveBeenCalledTimes(2);
    });

    it("takes a request to repeat as an answer when the question was never read out", async () => {
        const given = props({
            readingExpected: false,
            transcribe: vi.fn().mockResolvedValue(said("Could you repeat the question?", true)),
        });
        const { rerender } = render(<VoiceAnswerPanel {...given} />);

        await askToRepeat(given, rerender);

        expect(given.onRepeat).not.toHaveBeenCalled();
        expect(given.onSubmit).toHaveBeenCalledWith("Could you repeat the question?", { cutShort: false, repeats: 0 });
    });

    it("sends the number of repeats with the answer", async () => {
        const answers = [said("Could you repeat the question?", true), said(SPOKEN)];
        const given = props({ readingExpected: true, transcribe: vi.fn(() => Promise.resolve(answers.shift()!)) });
        const { rerender } = render(<VoiceAnswerPanel {...given} />);
        await askToRepeat(given, rerender);
        rerender(<VoiceAnswerPanel {...given} reading />);
        await seconds(1);
        rerender(<VoiceAnswerPanel {...given} reading={false} level={0.6} />);
        await seconds(3);

        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: /Submit answer/ }));
        });
        await seconds(0);

        expect(given.onSubmit).toHaveBeenCalledWith(SPOKEN, { cutShort: false, repeats: 1 });
    });

    it("asks the candidate to speak again when nothing was heard and goes on listening", async () => {
        const given = props({ level: 0.6, transcribe: vi.fn().mockResolvedValue(said("  ")) });
        render(<VoiceAnswerPanel {...given} />);
        await seconds(1);
        await seconds(3);

        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: /Submit answer/ }));
        });
        await seconds(1);

        expect(given.onSubmit).not.toHaveBeenCalled();
        expect(screen.getByText(TURN_NOTICES.nothingHeard)).toBeInTheDocument();
        expect(startRecording).toHaveBeenCalledTimes(2);
    });

    it("retains the recorded answer for retry when transcription fails", async () => {
        const given = props({
            level: 0.6,
            transcribe: vi.fn().mockRejectedValue(new InterviewApiError(HTTP.unavailable, "down")),
        });
        render(<VoiceAnswerPanel {...given} />);
        await seconds(1);
        await seconds(3);

        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: /Submit answer/ }));
        });
        await seconds(0);

        expect(given.onFallback).not.toHaveBeenCalled();
        const firstAudio = given.transcribe.mock.calls[0][0];
        given.transcribe.mockResolvedValueOnce(said(SPOKEN));
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Retry transcription" })); });
        expect(given.transcribe.mock.calls[1][0]).toBe(firstAudio);
        expect(given.onSubmit).toHaveBeenCalledWith(SPOKEN, { cutShort: false, repeats: 0 });
    });

    it("offers working re-record recovery when audio decoding fails before a retryable blob exists", async () => {
        const broken = recorder();
        broken.stop.mockRejectedValueOnce(new Error("decodeAudioData failed"));
        vi.mocked(startRecording).mockResolvedValueOnce(broken).mockResolvedValue(recorder());
        const given = props({ level: .6 });
        render(<VoiceAnswerPanel {...given}/>);
        await seconds(1);
        await act(async () => fireEvent.click(screen.getByRole("button", { name: /Submit answer/ })));
        expect(screen.queryByRole("button", { name: "Retry transcription" })).not.toBeInTheDocument();
        expect(screen.getByText("The recording could not be processed. Record your answer again.")).toBeInTheDocument();
        expect(broken.cancel).toHaveBeenCalledOnce();
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Record answer again" })));
        await seconds(1);
        expect(startRecording).toHaveBeenCalledTimes(2);
        await act(async () => fireEvent.click(screen.getByRole("button", { name: /Submit answer/ })));
        expect(given.onSubmit).toHaveBeenCalledWith(SPOKEN, { cutShort: false, repeats: 0 });
        expect(given.transcribe).toHaveBeenCalledOnce();
    });
    it("retains the audio after a processing limit and retries only on explicit request", async () => {
        const given = props({ transcribe: vi.fn().mockRejectedValue(new InterviewApiError(HTTP.tooManyRequests, "limit")) });
        render(<VoiceAnswerPanel {...given}/>);
        await seconds(1);
        await act(async () => fireEvent.click(screen.getByRole("button", { name: /Submit answer/ })));
        expect(screen.queryByRole("button", { name: "Retry transcription" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Type answer|Type instead/ })).not.toBeInTheDocument();
        expect(screen.getByText(TURN_NOTICES.limit)).toBeInTheDocument();
        await seconds(10);
        expect(given.transcribe).toHaveBeenCalledOnce();
        expect(given.onSubmit).not.toHaveBeenCalled();
        const audio = given.transcribe.mock.calls[0][0];
        given.transcribe.mockResolvedValueOnce(said(SPOKEN));
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Retry voice processing" })));
        expect(given.transcribe.mock.calls[1][0]).toBe(audio);
        expect(given.onSubmit).toHaveBeenCalledWith(SPOKEN, { cutShort: false, repeats: 0 });
        expect(given.onFallback).not.toHaveBeenCalled();
    });
    it("keeps successful earlier segment text when a later segment reaches the STT limit", async () => {
        const given = props({ limits: { ...LIMITS, answerLimitSeconds: 300 }, level: .6,
            transcribe: vi.fn().mockResolvedValueOnce(said("Earlier reasoning")).mockRejectedValueOnce(new InterviewApiError(HTTP.tooManyRequests, "limit")) });
        render(<VoiceAnswerPanel {...given}/>);
        await seconds(1);
        await seconds(101);
        await act(async () => fireEvent.click(screen.getByRole("button", { name: /Submit answer/ })));
        await seconds(0);
        expect(given.transcribe).toHaveBeenCalledTimes(2);
        const latestAudio = given.transcribe.mock.calls[1][0];
        given.transcribe.mockResolvedValueOnce(said("Later explanation"));
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Retry voice processing" })));
        expect(given.transcribe).toHaveBeenCalledTimes(3);
        expect(given.transcribe.mock.calls[2][0]).toBe(latestAudio);
        expect(given.onSubmit).toHaveBeenCalledWith("Earlier reasoning Later explanation", { cutShort: false, repeats: 0 });
        expect(given.onFallback).not.toHaveBeenCalled();
    });
    it("does not repeat a question or reopen recording when transcription completes after unmount", async () => {
        let finish!: (value: ReturnType<typeof said>) => void;
        const given = props({ readingExpected: true, transcribe: vi.fn(() => new Promise<ReturnType<typeof said>>((resolve) => { finish = resolve; })) });
        const { unmount } = render(<VoiceAnswerPanel {...given}/>);
        await seconds(4);
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Submit answer/ })); });
        unmount();
        await act(async () => finish(said("Please repeat", true)));
        expect(given.onRepeat).not.toHaveBeenCalled();
        expect(given.onSubmit).not.toHaveBeenCalled();
        expect(startRecording).toHaveBeenCalledOnce();
    });
    it("keeps transcription results when recording is muted before submission and retries without another API call", async () => {
        let finish!: (value: ReturnType<typeof said>) => void;
        const given = props({ transcribe: vi.fn(() => new Promise<ReturnType<typeof said>>((resolve) => { finish = resolve; })) });
        const { rerender } = render(<VoiceAnswerPanel {...given} paused={false}/>);
        await seconds(1);
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Submit answer/ })); });
        rerender(<VoiceAnswerPanel {...given} paused/>);
        await act(async () => finish(said(SPOKEN)));
        expect(given.onSubmit).not.toHaveBeenCalled();
        expect(screen.getByRole("button", { name: "Retry transcription" })).toBeDisabled();
        rerender(<VoiceAnswerPanel {...given} paused={false}/>);
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Retry transcription" })); });
        expect(given.onSubmit).toHaveBeenCalledWith(SPOKEN, { cutShort: false, repeats: 0 });
        expect(given.transcribe).toHaveBeenCalledOnce();
    });
    it("treats an exact request for a moment as coordination instead of submitting an answer", async () => {
        const given = props({ transcribe: vi.fn().mockResolvedValue(said("Chờ tôi một chút.")) });
        render(<VoiceAnswerPanel {...given}/>);
        await seconds(1);
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Submit answer/ })); });
        expect(given.onSubmit).not.toHaveBeenCalled();
        expect(given.onRepeat).not.toHaveBeenCalled();
        expect(screen.getByText(/Your answer has not been sent/)).toBeInTheDocument();
    });
    it("keeps microphone denial in voice mode until the candidate explicitly retries", async () => {
        vi.mocked(startRecording).mockRejectedValue(Object.assign(new Error("blocked"), { name: "NotAllowedError" }));
        const given = props();

        render(<VoiceAnswerPanel {...given} />);
        await seconds(1);

        expect(given.onFallback).not.toHaveBeenCalled();
        expect(screen.getByText(TURN_NOTICES.denied)).toBeInTheDocument();
        expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
        await seconds(10);
        expect(startRecording).toHaveBeenCalledOnce();
        vi.mocked(startRecording).mockResolvedValueOnce(recorder());
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Record answer again" })));
        await seconds(1);
        expect(startRecording).toHaveBeenCalledTimes(2);
        await act(async () => fireEvent.click(screen.getByRole("button", { name: /Submit answer/ })));
        expect(given.onSubmit).toHaveBeenCalledWith(SPOKEN, { cutShort: false, repeats: 0 });
    });

    it("does not show the manual typing fallback", () => {
        const given = props();
        render(<VoiceAnswerPanel {...given} />);

        expect(screen.queryByRole("button", { name: /Type instead/ })).not.toBeInTheDocument();
        expect(given.onFallback).not.toHaveBeenCalled();
    });
});
