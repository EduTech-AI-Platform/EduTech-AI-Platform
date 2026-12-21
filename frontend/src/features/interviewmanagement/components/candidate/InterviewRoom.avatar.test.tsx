import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CandidateInterview } from "../../types/interview.types";
import { InterviewRoom } from "./InterviewRoom";

vi.mock("./AudioOrbInterviewer", () => ({ AudioOrbInterviewer: () => <div role="img" aria-label="Voice orb interviewer"/> }));

const interview: CandidateInterview = {
    interviewId: "session", status: "IN_PROGRESS", position: "Developer", questionCount: 3, answeredCount: 0,
    currentQuestion: null, awaitingQuestion: true, voiceAvailable: true, dictationAvailable: false,
};

describe("interviewer provider selection", () => {
    it.each([undefined, "TALKING_HEAD", "SIMLI", "AUDIO_ORB"] as const)("renders only the voice orb for %s", (avatarProvider) => {
        render(<InterviewRoom interview={{ ...interview, avatarProvider }} busy={false} problem={null} onAnswer={vi.fn()} onRetryQuestion={vi.fn()} onFinish={vi.fn()} onSpeak={vi.fn()} onTranscribe={vi.fn()} />);
        expect(screen.getByRole("img", { name: "Voice orb interviewer" })).toBeInTheDocument();
        expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    });
});
