import { answerRequest, answerResponse, clearResponseTiming } from "../utils/responseTiming";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { CandidateMessage } from "../components/candidate/CandidateMessage";
import { CandidateReplay } from "../components/candidate/CandidateReplay";
import { CandidateShell } from "../components/candidate/CandidateShell";
import { DeviceCheck } from "../components/candidate/DeviceCheck";
import { InterviewRoom } from "../components/candidate/InterviewRoom";
import { WelcomePanel } from "../components/candidate/WelcomePanel";
import { useCandidateSession } from "../hooks/useCandidateSession";
import { useSessionRecording } from "../hooks/useSessionRecording";
import type { AnswerMeta, CandidateInterview, ConsentCode } from "../types/interview.types";

const SUBMITTED_STATUSES = ["PRACTICE_COMPLETED", "REPORTING", "REPORT_FAILED", "PENDING_REVIEW", "APPROVED", "REJECTED"];
const TOKEN_PARAM = "token";
type PendingEvidenceAction = { kind: "answer"; text: string; meta?: AnswerMeta } | { kind: "finish" | "devices" | "resume" };
const RECORDING_PROBLEM = "Your recording has not been saved. Keep this tab open and retry the upload before continuing.";

function Loading() {
    return (
        <p role="status" className="flex items-center justify-center gap-2 py-10 text-sm text-slate-600">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Loading your interview...
        </p>
    );
}

function Farewell({ interview, speaker }: { interview: CandidateInterview; speaker?: string }) {
    const language = interview.language === "vi" ? "vi" : "en";
    const audio = useRef<HTMLAudioElement>(null);
    useEffect(() => {
        const element = audio.current;
        if (!element) return;
        let cancelled = false;
        const play = async () => {
            if (speaker && element.setSinkId) await element.setSinkId(speaker).catch(() => undefined);
            if (!cancelled) await element.play().catch(() => undefined);
        };
        void play();
        return () => { cancelled = true; element.pause(); };
    }, [speaker]);
    return <>
        <audio ref={audio} src={`/interview/thanks-${language}.wav`} controls aria-label="Closing message" className="mx-auto mt-4 max-w-full" />
        {interview.coaching && interview.answeredCount > 0 && <p className="mt-3">
            You completed {interview.answeredCount} {interview.answeredCount === 1 ? "answer" : "answers"}.{" "}
            {interview.answersAtLimit ? <>
                {interview.answersAtLimit} {interview.answersAtLimit === 1 ? "answer reached" : "answers reached"} the time limit.
                Try leading with your conclusion, then give one concrete example.
            </> : "Review your examples with your interviewer and discuss how you explained your decisions."}
        </p>}
    </>;
}

function Ended({ interview, speaker }: { interview: CandidateInterview; speaker?: string }) {
    if (SUBMITTED_STATUSES.includes(interview.status)) {
        return (
            <>
                <CandidateMessage tone="success" title="Thank you, your interview is complete">
                    <p>{interview.status === "PRACTICE_COMPLETED" ? "Practice complete. No score will be issued." : "Your answers have been submitted for review."}{!interview.replay && " You can close this page."}</p>
                </CandidateMessage>
                {interview.language && <Farewell interview={interview} speaker={speaker} />}
                {interview.replay && <CandidateReplay key={interview.interviewId} replay={interview.replay} />}
            </>
        );
    }
    return (
        <>
        <CandidateMessage tone="problem" title="This interview has ended">
            <p>It can no longer be continued. If you think this is a mistake, contact the teacher who invited you.</p>
        </CandidateMessage>
        {interview.status === "ABANDONED" && interview.language && <Farewell interview={interview} speaker={speaker} />}
        </>
    );
}

export default function InterviewJoinPage() {
    const [params, setParams] = useSearchParams();
    const session = useCandidateSession(params.get(TOKEN_PARAM), () => {
        const remaining = new URLSearchParams(params);
        remaining.delete(TOKEN_PARAM);
        setParams(remaining, { replace: true });
    });
    const { interview, preview } = session;
    const recording = useSessionRecording(session.accessToken, interview?.durationMinutes, interview?.status === "IN_PROGRESS" && session.pausedSeconds != null);
    useEffect(() => {
        if (!recording.storageWarning && !recording.recovering) return;
        const warning = toast.warning(recording.storageWarning
            ? "Local backup is unavailable. Keep this tab open until the recording is uploaded."
            : "A recording upload is pending. Keep this page open while we retry.", { duration: Infinity });
        return () => { toast.dismiss(warning); };
    }, [recording.storageWarning, recording.recovering]);
    const [leftSetup, setLeftSetup] = useState(false);
    const [evidenceBusy, setEvidenceBusy] = useState(false);
    const [evidenceProblem, setEvidenceProblem] = useState<string | null>(null);
    const [pendingAction, setPendingAction] = useState<PendingEvidenceAction | null>(null);
    const actionLocked = useRef(false);
    useEffect(() => clearResponseTiming, []);
    const [agreed, setAgreed] = useState<ConsentCode[]>([]);
    const open = interview?.status === "READY" || interview?.status === "IN_PROGRESS";
    const { release } = recording;

    const [networkRecovery, setNetworkRecovery] = useState<"blocked" | "retry" | "unsaved" | null>(null);
    const [networkError, setNetworkError] = useState("");
    const recoveringNetwork = useRef(false);
    const initialFlush = useRef<Promise<void> | null>(null);
    const denied = session.networkBlocked || recording.networkBlocked;
    const { flushForHandoff } = recording;
    useEffect(() => {
        if (!denied || networkRecovery || initialFlush.current || recording.phase !== "recording") return;
        setNetworkRecovery("blocked");
        initialFlush.current = flushForHandoff().catch(() => undefined);
    }, [denied, networkRecovery, recording.phase, flushForHandoff]);

    useEffect(() => {
        if (interview && !open && !networkRecovery && !denied) release();
    }, [interview, open, release, networkRecovery, denied]);

    const recoverNetwork = async () => {
        if (recoveringNetwork.current) return;
        recoveringNetwork.current = true;
        setNetworkRecovery("retry");
        setNetworkError("");
        try {
            const next = await session.retryLoad();
            if (!next) {
                setNetworkRecovery(networkRecovery === "unsaved" ? "unsaved" : initialFlush.current ? "blocked" : null);
                return;
            }
            await initialFlush.current;
            if ("status" in next && "consent" in next) {
                if (next.status !== "IN_PROGRESS" && next.status !== "READY") {
                    const saved = await recording.stopForTerminal();
                    recording.clearNetworkBlock();
                    setNetworkRecovery(saved ? null : "unsaved");
                    initialFlush.current = null;
                    return;
                }
                if (initialFlush.current && recording.phase === "recording") {
                    await flushForHandoff();
                    if (!await recording.begin({ audio: next.consent.recordAudio, video: next.consent.recordVideo })) {
                        setNetworkError("Recording could not resume. Check your devices and try again.");
                        setNetworkRecovery("blocked");
                        return;
                    }
                }
            }
            initialFlush.current = null;
            recording.clearNetworkBlock();
            setNetworkRecovery(null);
        } catch {
            setNetworkError("Pending recording could not be saved. Keep this tab open and try again.");
            setNetworkRecovery("blocked");
        } finally {
            recoveringNetwork.current = false;
        }
    };

    const runEvidenceAction = async (action: PendingEvidenceAction, saved?: Promise<boolean>) => {
        if (actionLocked.current || !interview) return;
        actionLocked.current = true;
        setEvidenceBusy(true);
        setPendingAction(action);
        setEvidenceProblem(null);
        try {
            try {
                if (saved) {
                    if (!await saved) throw new Error(RECORDING_PROBLEM);
                } else await recording.flushForHandoff();
            }
            catch { setEvidenceProblem(RECORDING_PROBLEM); return; }
            setPendingAction(null);
            if (action.kind === "answer") {
                answerRequest();
                await session.sendAnswer(action.text, action.meta, async (next) => {
                    if (next?.status === "IN_PROGRESS") answerResponse();
                    if (!next || next.status === "IN_PROGRESS") {
                        if (!(await recording.begin({ audio: interview.consent.recordAudio, video: interview.consent.recordVideo }))) {
                            setPendingAction({ kind: "resume" });
                            setEvidenceProblem(RECORDING_PROBLEM);
                            throw new Error(RECORDING_PROBLEM);
                        }
                    } else await recording.complete();
                });
            } else if (action.kind === "finish") {
                try { await session.finishEarly(); await recording.complete(); }
                catch (error) {
                    await recording.begin({ audio: interview.consent.recordAudio, video: interview.consent.recordVideo });
                    throw error;
                }
            } else if (action.kind === "devices") {
                try { await recording.stopAndFlush(); }
                catch { setPendingAction(action); setEvidenceProblem(RECORDING_PROBLEM); return; }
                await recording.prepare(interview.consent.recordVideo);
            } else {
                if (!(await recording.begin({ audio: interview.consent.recordAudio, video: interview.consent.recordVideo }))) setEvidenceProblem(RECORDING_PROBLEM);
            }
        } catch {
            if (recording.lostParts) setEvidenceProblem(RECORDING_PROBLEM);
        } finally {
            actionLocked.current = false;
            setEvidenceBusy(false);
        }
    };
    const startInterview = async (resuming: boolean) => {
        if (!interview) return;
        const { consent } = interview;
        if (!consent.given && !(await session.agree(consent.items.map((item) => item.code)))) return;
        const recordingStarted = await recording.begin({ audio: consent.recordAudio, video: consent.recordVideo });
        if (!recordingStarted) return;
        if (!resuming || interview?.awaitingQuestion) session.start(resuming ? undefined : {
            stop: recording.stopAndFlush,
            restart: () => recording.begin({ audio: consent.recordAudio, video: consent.recordVideo }),
        });
    };

    if (networkRecovery === "unsaved") {
        return <CandidateShell><CandidateMessage tone="problem" title="This interview has ended with unsaved recording"
            action={<Button onClick={() => void recoverNetwork()}>Try again</Button>}>
            <p>Some recording segments have not been saved. They are still held in this tab. Keep it open while you retry.</p>
        </CandidateMessage></CandidateShell>;
    }
    if (denied || networkRecovery) {
        return <CandidateShell><CandidateMessage tone="problem" title="This network is not allowed"
            action={<Button disabled={networkRecovery === "retry"} onClick={() => void recoverNetwork()}>
                {networkRecovery === "retry" ? "Recovering..." : "Try again"}
            </Button>}>
            <p>Connect to an allowed network and try again. Keep this tab open.</p>
            {networkError && <p>{networkError}</p>}
        </CandidateMessage></CandidateShell>;
    }

    if (leftSetup) {
        return (
            <CandidateShell>
                <CandidateMessage
                    tone="setup"
                    title="You have left setup"
                    action={<Button onClick={() => setLeftSetup(false)}>Return to setup</Button>}
                >
                    <p>Your interview has not been cancelled. You can return to setup while your invitation remains valid.</p>
                </CandidateMessage>
            </CandidateShell>
        );
    }

    if (session.invalid && (recording.recovering || recording.recoveryResult)) {
        const expired = recording.recoveryResult === "expired";
        return <CandidateShell>
            <CandidateMessage tone={recording.recovering || expired ? "problem" : "success"}
                title={recording.recovering ? "Recording upload pending" : expired ? "Recording backup expired" : "Pending recording uploaded"}>
                <p role="status">{recording.recovering
                    ? "Keep this page open. We will retry while your interview is active."
                    : expired ? "Some parts could not be uploaded before the local backup expired."
                        : "The saved parts were uploaded. This does not reopen or submit the interview."}</p>
                <p>Contact the interviewer if you need to resume your interview.</p>
            </CandidateMessage>
        </CandidateShell>;
    }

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
                <CandidateMessage tone="problem" title="We could not load your interview" action={<Button onClick={session.retryLoad}>Try again</Button>}>
                    <p>Check your connection and try again.</p>
                </CandidateMessage>
            </CandidateShell>
        );
    }

    if (session.loading || (!interview && !preview)) {
        return <CandidateShell><Loading /></CandidateShell>;
    }

    if (!interview && preview) {
        return (
            <CandidateShell setup>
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

    const evidenceAlert = (evidenceProblem || recording.lostParts) && <div role="alert" className="m-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        <p>{evidenceProblem || RECORDING_PROBLEM}</p>
        <Button className="mt-3" disabled={evidenceBusy || session.busy} onClick={() => void runEvidenceAction(pendingAction ?? { kind: "resume" })}>{evidenceBusy ? "Saving recording..." : "Retry recording upload"}</Button>
    </div>;

    if (interview.status === "READY" || (interview.status === "IN_PROGRESS" && recording.phase !== "recording")) {
        const resuming = interview.status === "IN_PROGRESS";
        return (
            <CandidateShell setup>
                {evidenceAlert}
                <DeviceCheck
                    title={interview.title ?? interview.position ?? "Interview"}
                    position={interview.position}
                    candidateName={interview.candidateName}
                    durationMinutes={interview.durationMinutes}
                    setup={recording.setup}
                    onLeave={() => { recording.release(); setLeftSetup(true); }}
                    description={resuming
                        ? "Your answers are saved. Turn your camera and microphone on again to carry on."
                        : undefined}
                    startLabel={resuming ? "Carry on with the interview" : "Start the interview"}
                    phase={recording.phase}
                    stream={recording.stream}
                    showCamera={interview.consent.recordVideo}
                    items={interview.consent.items}
                    agreed={agreed}
                    alreadyAgreed={interview.consent.given}
                    busy={session.busy || evidenceBusy || pendingAction !== null}
                    problem={session.waitingForSlot ? "All interview slots are busy. Recording is stopped and your timer has not started. We’ll try again automatically."
                        : session.pausedSeconds != null ? "Waiting for the interviewer. Your time is paused. We’ll continue automatically." : session.problem}
                    onAgree={(code, isAgreed) => setAgreed((current) => isAgreed ? [...new Set([...current, code])] : current.filter((value) => value !== code))}
                    onAllow={() => void recording.prepare(interview.consent.recordVideo)}
                    onStart={() => void startInterview(resuming)}
                />
            </CandidateShell>
        );
    }

    if (interview.status === "IN_PROGRESS") {
        return (
            <CandidateShell wide>
                {evidenceAlert}
                <InterviewRoom
                    pausedSeconds={session.pausedSeconds}
                    interview={interview}
                    recordingStatus={recording.lostParts ? "Upload pending" : evidenceBusy ? "Saving" : recording.active ? "Recording" : undefined}
                    busy={session.busy || evidenceBusy || pendingAction !== null}
                    problem={session.problem}
                    prepareRecording={recording.flushForHandoff}
                    onAnswer={(text, meta, saved) => void runEvidenceAction({ kind: "answer", text, meta }, saved)}
                    onRetryQuestion={session.retryQuestion}
                    onFinish={() => void runEvidenceAction({ kind: "finish" })}
                    onPlayed={session.played}
                    onSpeak={session.speakQuestion}
                    liveApi={session.liveApi}
                    onTranscribe={session.transcribeAnswer}
                    stream={recording.stream}
                    audioOutputId={recording.setup?.speakerId}
                    onChangeDevices={() => void runEvidenceAction({ kind: "devices" })}
                />
            </CandidateShell>
        );
    }

    return <CandidateShell><Ended interview={interview} speaker={recording.setup?.speakerId} /></CandidateShell>;
}
