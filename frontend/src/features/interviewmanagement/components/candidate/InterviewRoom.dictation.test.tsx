import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HTTP, InterviewApiError } from "../../api/interview.errors";
import { DICTATION_NOTICES, MAX_RECORDING_SECONDS } from "../../hooks/useDictation";
import type { CandidateInterview } from "../../types/interview.types";
import { InterviewRoom } from "./InterviewRoom";

const startRecording = vi.hoisted(() => vi.fn());

vi.mock("../../utils/recorder", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../utils/recorder")>()),
    startRecording,
}));

const QUESTION = "How would you find the slowest query in a busy service?";
const SPOKEN = "I would measure the query first";
const RECORDED = new Blob(["wav"], { type: "audio/wav" });

function interview(dictationAvailable = true): CandidateInterview {
    return {
        interviewId: "7d0a6a64-5e0b-4cc2-9a8b-0c1f4a3d9e21",
        status: "IN_PROGRESS",
        position: "Backend developer",
        questionCount: 3,
        answeredCount: 0,
        currentQuestion: { number: 1, text: QUESTION },
        awaitingQuestion: false,
        voiceAvailable: false,
        dictationAvailable,
    };
}

function renderRoom(transcribe: (audio: Blob) => Promise<string>, onAnswer = vi.fn(), available = true) {
    const view = render(
        <InterviewRoom
            interview={interview(available)}
            busy={false}
            problem={null}
            onAnswer={onAnswer}
            onRetryQuestion={vi.fn()}
            onFinish={vi.fn()}
            onSpeak={vi.fn()}
            onTranscribe={transcribe}
        />,
    );
    return { onAnswer, unmount: view.unmount };
}

function fakeRecorder() {
    return { stop: vi.fn(() => Promise.resolve(RECORDED)), cancel: vi.fn() };
}

function denied(name: string) {
    const error = new Error(name);
    error.name = name;
    return error;
}

async function dictateFor(seconds: number) {
    fireEvent.click(screen.getByRole("button", { name: /Dictate/ }));
    await screen.findByRole("button", { name: /Stop and write it down/ });
    await act(async () => {
        await vi.advanceTimersByTimeAsync(seconds * 1000);
    });
}

describe("InterviewRoom dictation", () => {
    beforeEach(() => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        startRecording.mockReset();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("offers dictation only when the server has it", () => {
        renderRoom(vi.fn(), vi.fn(), false);

        expect(screen.queryByRole("button", { name: /Dictate/ })).toBeNull();
    });

    it("asks for the microphone only when Dictate is pressed", () => {
        renderRoom(vi.fn());

        expect(startRecording).not.toHaveBeenCalled();
    });

    it("records, sends the recording and puts the words in the answer box without sending the answer", async () => {
        const recorder = fakeRecorder();
        startRecording.mockResolvedValue(recorder);
        const transcribe = vi.fn(() => Promise.resolve(SPOKEN));
        const { onAnswer } = renderRoom(transcribe);

        await dictateFor(3);
        expect(screen.getByRole("status")).toHaveTextContent("Recording 0:03 of 2:00");
        fireEvent.click(screen.getByRole("button", { name: /Stop and write it down/ }));

        await waitFor(() => expect(screen.getByLabelText("Your answer")).toHaveValue(SPOKEN));
        expect(transcribe).toHaveBeenCalledWith(RECORDED);
        expect(onAnswer).not.toHaveBeenCalled();
        expect(screen.getByRole("button", { name: /Dictate/ })).toBeEnabled();
    });

    it("adds what was said to what was already typed", async () => {
        startRecording.mockResolvedValue(fakeRecorder());
        renderRoom(vi.fn(() => Promise.resolve(SPOKEN)));
        fireEvent.change(screen.getByLabelText("Your answer"), { target: { value: "First I would look at the plan." } });

        await dictateFor(2);
        fireEvent.click(screen.getByRole("button", { name: /Stop and write it down/ }));

        await waitFor(() => expect(screen.getByLabelText("Your answer")).toHaveValue(`First I would look at the plan. ${SPOKEN}`));
    });

    it("stops by itself at the longest allowed recording", async () => {
        const recorder = fakeRecorder();
        startRecording.mockResolvedValue(recorder);
        const transcribe = vi.fn(() => Promise.resolve(SPOKEN));
        renderRoom(transcribe);

        await dictateFor(MAX_RECORDING_SECONDS);

        await waitFor(() => expect(transcribe).toHaveBeenCalledTimes(1));
        expect(recorder.stop).toHaveBeenCalledTimes(1);
    });

    it("throws away a recording that is too short instead of sending it", async () => {
        const recorder = fakeRecorder();
        startRecording.mockResolvedValue(recorder);
        const transcribe = vi.fn();
        renderRoom(transcribe);
        fireEvent.click(screen.getByRole("button", { name: /Dictate/ }));
        fireEvent.click(await screen.findByRole("button", { name: /Stop and write it down/ }));

        expect(await screen.findByText(DICTATION_NOTICES.tooShort)).toBeInTheDocument();
        expect(recorder.cancel).toHaveBeenCalled();
        expect(transcribe).not.toHaveBeenCalled();
    });

    it.each([
        ["NotAllowedError", DICTATION_NOTICES.denied],
        ["NotFoundError", DICTATION_NOTICES.missing],
        ["NotSupportedError", DICTATION_NOTICES.unsupported],
    ])("says why the microphone cannot be used (%s) and leaves typing as it was", async (name, message) => {
        startRecording.mockRejectedValue(denied(name));
        renderRoom(vi.fn());
        fireEvent.change(screen.getByLabelText("Your answer"), { target: { value: "Typed already" } });

        fireEvent.click(screen.getByRole("button", { name: /Dictate/ }));

        expect(await screen.findByText(message)).toBeInTheDocument();
        expect(screen.getByLabelText("Your answer")).toHaveValue("Typed already");
    });

    it.each([
        [HTTP.unavailable, DICTATION_NOTICES.unavailable],
        [HTTP.tooManyRequests, DICTATION_NOTICES.limit],
        [HTTP.badRequest, DICTATION_NOTICES.unusable],
        [HTTP.payloadTooLarge, DICTATION_NOTICES.unusable],
    ])("explains a refusal with status %i in one line and keeps the box as it was", async (status, message) => {
        startRecording.mockResolvedValue(fakeRecorder());
        renderRoom(vi.fn(() => Promise.reject(new InterviewApiError(status, "no"))));

        await dictateFor(2);
        fireEvent.click(screen.getByRole("button", { name: /Stop and write it down/ }));

        expect(await screen.findByText(message)).toBeInTheDocument();
        expect(screen.getByLabelText("Your answer")).toHaveValue("");
    });

    it("says nothing was heard when the words come back empty", async () => {
        startRecording.mockResolvedValue(fakeRecorder());
        renderRoom(vi.fn(() => Promise.resolve("   ")));

        await dictateFor(2);
        fireEvent.click(screen.getByRole("button", { name: /Stop and write it down/ }));

        expect(await screen.findByText(DICTATION_NOTICES.silence)).toBeInTheDocument();
    });

    it("lets go of the microphone when the person leaves the screen", async () => {
        const recorder = fakeRecorder();
        startRecording.mockResolvedValue(recorder);
        const { unmount } = renderRoom(vi.fn());
        await dictateFor(1);

        unmount();

        expect(recorder.cancel).toHaveBeenCalled();
    });
});
