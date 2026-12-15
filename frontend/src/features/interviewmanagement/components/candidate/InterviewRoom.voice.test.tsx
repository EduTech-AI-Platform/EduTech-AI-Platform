import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HTTP, InterviewApiError } from "../../api/interview.errors";
import { VOICE_NOTICES } from "../../hooks/useQuestionVoice";
import type { CandidateInterview } from "../../types/interview.types";
import { InterviewRoom } from "./InterviewRoom";

class FakeAudio {
    static instances: FakeAudio[] = [];
    static refuseToPlay = false;
    onended: (() => void) | null = null;
    paused = false;
    readonly play = vi.fn(() => (FakeAudio.refuseToPlay ? Promise.reject(new DOMException("blocked", "NotAllowedError")) : Promise.resolve()));
    readonly pause = vi.fn(() => {
        this.paused = true;
    });

    constructor(readonly src: string) {
        FakeAudio.instances.push(this);
    }

    finish() {
        this.onended?.();
    }
}

const FIRST_QUESTION = "How would you find the slowest query in a busy service?";
const SECOND_QUESTION = "What happens to a hash map when a key changes after it was stored?";
const AUDIO = new Blob(["audio"], { type: "audio/mpeg" });

function interviewWith(question: { number: number; text: string } | null, voiceAvailable = true): CandidateInterview {
    return {
        interviewId: "7d0a6a64-5e0b-4cc2-9a8b-0c1f4a3d9e21",
        status: "IN_PROGRESS",
        position: "Backend developer",
        questionCount: 3,
        answeredCount: question ? question.number - 1 : 3,
        currentQuestion: question,
        awaitingQuestion: false,
        voiceAvailable,
        dictationAvailable: false,
    };
}

function room(interview: CandidateInterview, onSpeak: () => Promise<Blob>) {
    return (
        <InterviewRoom
            interview={interview}
            busy={false}
            problem={null}
            onAnswer={vi.fn()}
            onRetryQuestion={vi.fn()}
            onFinish={vi.fn()}
            onSpeak={onSpeak}
            onTranscribe={vi.fn()}
        />
    );
}

const first = { number: 1, text: FIRST_QUESTION };
const second = { number: 2, text: SECOND_QUESTION };

describe("InterviewRoom voice", () => {
    let createdUrls = 0;
    const revoke = vi.fn();

    beforeEach(() => {
        FakeAudio.instances = [];
        FakeAudio.refuseToPlay = false;
        createdUrls = 0;
        revoke.mockClear();
        vi.stubGlobal("Audio", FakeAudio);
        Object.defineProperty(URL, "createObjectURL", { value: vi.fn(() => `blob:question-${++createdUrls}`), configurable: true, writable: true });
        Object.defineProperty(URL, "revokeObjectURL", { value: revoke, configurable: true, writable: true });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("reads the question aloud as soon as it appears and still shows it as text", async () => {
        const speak = vi.fn(() => Promise.resolve(AUDIO));

        render(room(interviewWith(first), speak));

        await waitFor(() => expect(FakeAudio.instances).toHaveLength(1));
        expect(speak).toHaveBeenCalledTimes(1);
        expect(FakeAudio.instances[0].src).toBe("blob:question-1");
        expect(FakeAudio.instances[0].play).toHaveBeenCalledTimes(1);
        expect(screen.getByText(FIRST_QUESTION)).toBeInTheDocument();
        expect(await screen.findByRole("button", { name: "Stop" })).toBeInTheDocument();
    });

    it("shows nothing about voice and asks for nothing when the server has no voice", async () => {
        const speak = vi.fn(() => Promise.resolve(AUDIO));

        render(room(interviewWith(first, false), speak));

        expect(screen.getByText(FIRST_QUESTION)).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Listen|Stop/ })).toBeNull();
        await act(async () => {
            await Promise.resolve();
        });
        expect(speak).not.toHaveBeenCalled();
        expect(FakeAudio.instances).toHaveLength(0);
    });

    it("plays the same question again from memory without asking the server again", async () => {
        const speak = vi.fn(() => Promise.resolve(AUDIO));
        render(room(interviewWith(first), speak));
        await waitFor(() => expect(FakeAudio.instances).toHaveLength(1));
        act(() => FakeAudio.instances[0].finish());

        fireEvent.click(await screen.findByRole("button", { name: "Listen" }));

        await waitFor(() => expect(FakeAudio.instances).toHaveLength(2));
        expect(speak).toHaveBeenCalledTimes(1);
        expect(FakeAudio.instances[1].src).toBe("blob:question-1");
    });

    it("asks for new audio for the next question and gives the old audio back", async () => {
        const speak = vi.fn(() => Promise.resolve(AUDIO));
        const { rerender } = render(room(interviewWith(first), speak));
        await waitFor(() => expect(FakeAudio.instances).toHaveLength(1));

        rerender(room(interviewWith(second), speak));

        await waitFor(() => expect(FakeAudio.instances).toHaveLength(2));
        expect(speak).toHaveBeenCalledTimes(2);
        expect(FakeAudio.instances[0].pause).toHaveBeenCalled();
        expect(FakeAudio.instances[1].src).toBe("blob:question-2");
        expect(revoke).toHaveBeenCalledWith("blob:question-1");
    });

    it("shows whether automatic reading is on and lets the person switch it", async () => {
        const speak = vi.fn(() => Promise.resolve(AUDIO));
        render(room(interviewWith(first), speak));
        await waitFor(() => expect(FakeAudio.instances).toHaveLength(1));
        act(() => FakeAudio.instances[0].finish());
        fireEvent.click(screen.getByRole("button", { name: /Read questions aloud: on/ }));
        expect(screen.getByRole("button", { name: /Read questions aloud: off/ })).toHaveAttribute("aria-pressed", "false");
    });

    it("does not read a new question by itself once automatic reading is off", async () => {
        const speak = vi.fn(() => Promise.resolve(AUDIO));
        const { rerender } = render(room(interviewWith(first), speak));
        await waitFor(() => expect(FakeAudio.instances).toHaveLength(1));
        fireEvent.click(await screen.findByRole("button", { name: /Read questions aloud: on/ }));

        rerender(room(interviewWith(second), speak));
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 20));
        });

        expect(speak).toHaveBeenCalledTimes(1);
        expect(screen.getByText(SECOND_QUESTION)).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Listen" }));
        await waitFor(() => expect(speak).toHaveBeenCalledTimes(2));
    });

    it("says the voice is unavailable and leaves the question readable when the server refuses", async () => {
        const speak = vi.fn(() => Promise.reject(new InterviewApiError(HTTP.unavailable, "down")));

        render(room(interviewWith(first), speak));

        expect(await screen.findByText(VOICE_NOTICES.unavailable)).toBeInTheDocument();
        expect(screen.getByText(FIRST_QUESTION)).toBeInTheDocument();
        expect(FakeAudio.instances).toHaveLength(0);
        expect(screen.getByRole("button", { name: "Listen" })).toBeEnabled();
    });

    it("says the question was read out too many times when the server answers 429", async () => {
        const speak = vi.fn(() => Promise.reject(new InterviewApiError(HTTP.tooManyRequests, "limit")));

        render(room(interviewWith(first), speak));

        expect(await screen.findByText(VOICE_NOTICES.limit)).toBeInTheDocument();
    });

    it("asks the person to press Listen when the browser refuses to play by itself", async () => {
        FakeAudio.refuseToPlay = true;
        const speak = vi.fn(() => Promise.resolve(AUDIO));

        render(room(interviewWith(first), speak));

        expect(await screen.findByText(VOICE_NOTICES.blocked)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Listen" })).toBeInTheDocument();
    });

    it("stops the sound when the person presses Stop", async () => {
        const speak = vi.fn(() => Promise.resolve(AUDIO));
        render(room(interviewWith(first), speak));
        fireEvent.click(await screen.findByRole("button", { name: "Stop" }));

        expect(FakeAudio.instances[0].pause).toHaveBeenCalled();
        expect(screen.getByRole("button", { name: "Listen" })).toBeInTheDocument();
    });

    it("stops the sound and gives the audio back when the person leaves the screen", async () => {
        const speak = vi.fn(() => Promise.resolve(AUDIO));
        const { unmount } = render(room(interviewWith(first), speak));
        await waitFor(() => expect(FakeAudio.instances).toHaveLength(1));

        unmount();

        expect(FakeAudio.instances[0].pause).toHaveBeenCalled();
        await waitFor(() => expect(revoke).toHaveBeenCalledWith("blob:question-1"));
    });
});
