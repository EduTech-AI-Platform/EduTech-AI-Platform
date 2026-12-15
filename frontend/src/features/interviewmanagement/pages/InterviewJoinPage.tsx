import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CandidateMessage } from "../components/candidate/CandidateMessage";
import { CandidateShell } from "../components/candidate/CandidateShell";
import { DeviceCheck } from "../components/candidate/DeviceCheck";
import { InterviewRoom } from "../components/candidate/InterviewRoom";
import { WelcomePanel } from "../components/candidate/WelcomePanel";
import { useCandidateSession } from "../hooks/useCandidateSession";
import { useSessionRecording } from "../hooks/useSessionRecording";
import type { AnswerMeta, CandidateInterview, ConsentCode } from "../types/interview.types";

const SUBMITTED_STATUSES = ["REPORTING", "REPORT_FAILED", "PENDING_REVIEW", "APPROVED", "REJECTED"];
const TOKEN_PARAM = "token";

function Loading() {
    return (
        <p role="status" className="flex items-center justify-center gap-2 py-10 text-sm text-slate-600">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Loading your interview...
        </p>
    );
}

function Ended({ interview }: { interview: CandidateInterview }) {
    if (SUBMITTED_STATUSES.includes(interview.status)) {
        return (
            <CandidateMessage tone="success" title="Thank you, your interview is complete">
                <p>A teacher will read your answers and contact you. You can close this page.</p>
            </CandidateMessage>
        );
    }
    return (
        <CandidateMessage tone="problem" title="This interview has ended">
            <p>It can no longer be continued. If you think this is a mistake, contact the teacher who invited you.</p>
        </CandidateMessage>
    );
}

export default function InterviewJoinPage() {
    const [params] = useSearchParams();
    const session = useCandidateSession(params.get(TOKEN_PARAM));
    const { interview, preview } = session;
    const recording = useSessionRecording(session.accessToken);
    const [agreed, setAgreed] = useState<ConsentCode[]>([]);
    const open = interview?.status === "READY" || interview?.status === "IN_PROGRESS";
    const { release } = recording;

    useEffect(() => {
        if (interview && !open) release();
    }, [interview, open, release]);

    const sendAnswer = async (text: string, meta?: AnswerMeta) => {
        if (interview && interview.answeredCount + 1 >= interview.questionCount) await recording.stopAndFlush();
        session.sendAnswer(text, meta);
    };
    const finishEarly = async () => {
        await recording.stopAndFlush();
        session.finishEarly();
    };
    const startInterview = async (resuming: boolean) => {
        if (!interview) return;
        const { consent } = interview;
        if (!consent.given && !(await session.agree(consent.items.map((item) => item.code)))) return;
        await recording.begin({ audio: consent.recordAudio, video: consent.recordVideo });
        if (!resuming) session.start();
    };

    if (session.invalid) {
        return (
            <CandidateShell>
                <CandidateMessage tone="problem" title="This link does not work">
                    <p>It may have expired, been replaced by a newer email, or already been used.</p>
                    <p>Ask the teacher to send you a new invitation.</p>
                </CandidateMessage>
            </CandidateShell>
        );
    }

    if (session.loadFailed) {
        return (
            <CandidateShell>
                <CandidateMessage tone="problem" title="We could not load your interview">
                    <p>Check your connection and reload this page. Your answers are saved.</p>
                </CandidateMessage>
            </CandidateShell>
        );
    }

    if (session.loading || (!interview && !preview)) {
        return <CandidateShell><Loading /></CandidateShell>;
    }

    if (!interview && preview) {
        return (
            <CandidateShell>
                <WelcomePanel
                    summary={preview}
                    accepting={session.accepting}
                    onAccept={session.accept}
                />
            </CandidateShell>
        );
    }

    if (!interview) {
        return <CandidateShell><Loading /></CandidateShell>;
    }

    if (interview.status === "READY" || (interview.status === "IN_PROGRESS" && recording.phase !== "recording")) {
        const resuming = interview.status === "IN_PROGRESS";
        return (
            <CandidateShell>
                <DeviceCheck
                    title={resuming ? "Welcome back" : interview.position ?? "Interview"}
                    description={resuming
                        ? "Your answers are saved. Turn your camera and microphone on again to carry on."
                        : `You accepted the invitation. There are ${interview.questionCount} questions. Check your camera and microphone and start when you are in a quiet place.`}
                    startLabel={resuming ? "Carry on with the interview" : "Start the interview"}
                    phase={recording.phase}
                    stream={recording.stream}
                    showCamera={interview.consent.recordVideo}
                    items={interview.consent.items}
                    agreed={agreed}
                    alreadyAgreed={interview.consent.given}
                    busy={session.busy}
                    problem={session.problem}
                    onAgree={(code, isAgreed) => setAgreed((current) => isAgreed ? [...new Set([...current, code])] : current.filter((value) => value !== code))}
                    onAllow={() => void recording.prepare(interview.consent.recordVideo)}
                    onStart={() => void startInterview(resuming)}
                />
            </CandidateShell>
        );
    }

    if (interview.status === "IN_PROGRESS") {
        return (
            <CandidateShell>
                <InterviewRoom
                    interview={interview}
                    busy={session.busy}
                    problem={session.problem}
                    onAnswer={(text, meta) => void sendAnswer(text, meta)}
                    onRetryQuestion={session.retryQuestion}
                    onFinish={() => void finishEarly()}
                    onSpeak={session.speakQuestion}
                    onTranscribe={session.transcribeAnswer}
                    stream={recording.stream}
                />
            </CandidateShell>
        );
    }

    return <CandidateShell><Ended interview={interview} /></CandidateShell>;
}
