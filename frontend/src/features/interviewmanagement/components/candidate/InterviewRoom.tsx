import { RefreshCw, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { NO_PRESSURE_LIMITS } from "../../constants/interview.constants";
import { useQuestionVoice } from "../../hooks/useQuestionVoice";
import { useMicLevel } from "../../hooks/useMicLevel";
import { useAudioOrb } from "../../hooks/useAudioOrb";
import type { AnswerMeta, CandidateInterview, Dictation } from "../../types/interview.types";
import { InterviewBrand } from "./InterviewBrand";
import { InterviewStage } from "./InterviewStage";
import { QuestionVoiceControls } from "./QuestionVoiceControls";
import { TimeLeft } from "./TimeLeft";
import { VoiceAnswerPanel, type VoiceSubmitControls } from "./VoiceAnswerPanel";

interface InterviewRoomProps {
    interview: CandidateInterview;
    pausedSeconds?: number | null;
    busy: boolean;
    recordingStatus?: string;
    problem: string | null;
    prepareRecording?: () => Promise<void>;
    onAnswer: (answer: string, meta?: AnswerMeta, saved?: Promise<boolean>) => void;
    onRetryQuestion: () => void;
    onFinish: () => void;
    onPlayed?: (number: number) => Promise<void>;
    onSpeak: () => Promise<Blob | Response>;
    liveApi?: import("../../utils/liveDictation").LiveApi;
    onTranscribe: (audio: Blob) => Promise<Dictation>;
    stream?: MediaStream | null;
    audioOutputId?: string;
    onChangeDevices?: () => void;
}

export function InterviewRoom({ interview, pausedSeconds = null, busy, recordingStatus, problem, prepareRecording, onAnswer, onRetryQuestion, onFinish, onPlayed, onSpeak, onTranscribe, liveApi, stream = null, audioOutputId = "", onChangeDevices }: InterviewRoomProps) {
    const [volume, setVolume] = useState(1);
    const [mediaReady, setMediaReady] = useState(true);
    const level = useMicLevel(stream);
    const [confirmingLeave, setConfirmingLeave] = useState(false);
    const scheduledEnd = interview.endsAt ? Date.parse(interview.endsAt) : Infinity;
    const [now, setNow] = useState(() => Date.now());

    const question = interview.currentQuestion;
    const questionNumber = question?.number;
    const allowOverrun = !!question?.askedAt && !!stream && interview.dictationAvailable
        && scheduledEnd - Date.parse(question.askedAt) > 30000;
    const deadline = allowOverrun ? scheduledEnd + ((interview.answerLimitSeconds ?? 120) + 30) * 1000 : scheduledEnd;
    const acknowledged = useRef<number | null>(null);
    const [voiceControls, setVoiceControls] = useState<{ number: number | undefined; controls: VoiceSubmitControls } | null>(null);
    const receiveVoiceControls = useCallback((controls: VoiceSubmitControls | null) => {
        setVoiceControls(controls ? { number: questionNumber, controls } : null);
    }, [questionNumber]);
    const controls = voiceControls?.number === questionNumber ? voiceControls?.controls : null;
    const processing = !!controls?.processing || (busy && !!question);
    const closing = useRef(false);
    useEffect(() => {
        if (processing || !Number.isFinite(deadline)) return;
        const update = () => setNow(Date.now());
        const tick = window.setInterval(update, 1000);
        const timer = window.setTimeout(() => {
            window.clearInterval(tick);
            update();
        }, Math.max(0, deadline - Date.now()));
        document.addEventListener("visibilitychange", update);
        return () => {
            document.removeEventListener("visibilitychange", update);
            window.clearInterval(tick);
            window.clearTimeout(timer);
        };
    }, [deadline, processing]);
    const displayedPause = pausedSeconds ?? (processing && Number.isFinite(scheduledEnd) ? Math.max(0, Math.ceil((scheduledEnd - now) / 1000)) : null);
    const expired = pausedSeconds === null && now >= deadline;
    const orb = useAudioOrb(interview.voiceAvailable, stream);
    const voice = useQuestionVoice({ questionNumber: expired ? null : question?.number ?? null, available: interview.voiceAvailable, load: onSpeak, driver: orb.driver, outputDeviceId: audioOutputId, volume });

    useEffect(() => {
        if (!questionNumber || !onPlayed || !question?.askedAt || acknowledged.current === questionNumber
            || (!voice.ready && voice.state !== "playing")) return;
        acknowledged.current = questionNumber;
        void onPlayed(questionNumber).catch(() => {
            void onPlayed(questionNumber).catch(() => undefined);
        });
    }, [questionNumber, question?.askedAt, onPlayed, voice.ready, voice.state]);

    const voiceMode = stream !== null && interview.dictationAvailable;
    const close = useCallback(() => {
        if (busy || closing.current) return;
        closing.current = true;
        onFinish();
    }, [busy, onFinish]);
    useEffect(() => {
        if (expired && (!voiceMode || !question || interview.awaitingQuestion)) close();
    }, [expired, voiceMode, question, interview.awaitingQuestion, close]);
    const canAnswer = interview.voiceAvailable && voice.ready;
    const interviewerActivity = busy || voice.state === "loading" || (voiceMode && !canAnswer && voice.state === "idle") ? "thinking" : voice.state === "playing" ? "speaking" : voiceMode ? controls?.activity ?? "listening" : "listening";
    const limits = {
        silencePromptSeconds: interview.silencePromptSeconds ?? NO_PRESSURE_LIMITS.silencePromptSeconds,
        extensionSeconds: 30,
        answerLimitSeconds: interview.answerLimitSeconds ?? NO_PRESSURE_LIMITS.answerLimitSeconds,
        maxRepeats: interview.maxQuestionRepeats ?? NO_PRESSURE_LIMITS.maxRepeats,
    };

    return (
        <div className="interview-call">
            <header className="call-header">
                <InterviewBrand/>
                <div className="flex items-baseline justify-between gap-3">
                    <h1 className="text-lg font-semibold">{interview.title ?? interview.position ?? "Interview"}</h1>
                </div>
                <div className="call-header__status">{allowOverrun && now >= scheduledEnd ? <span role="timer">Final answer · Take your remaining answer time</span> : <TimeLeft pausedSeconds={displayedPause} endsAt={interview.endsAt} />}{recordingStatus && <span className="call-recording" data-state={recordingStatus}><i/>{recordingStatus}</span>}</div>
            </header>

            {pausedSeconds !== null && (
                <p role="status" className="rounded-lg bg-amber-50 p-3 text-center text-amber-900">
                    Your time is paused. Keep this tab open. The interview will continue automatically.
                </p>
            )}
            {problem && pausedSeconds === null && (
                <Alert variant="destructive">
                    <TriangleAlert aria-hidden="true" />
                    <AlertTitle>{problem}</AlertTitle>
                    {interview.awaitingQuestion && !expired && (
                        <AlertDescription>Your last answer is saved. Press the button to get the next question.</AlertDescription>
                    )}
                </Alert>
            )}

            {question && !busy && !interview.voiceAvailable && (
                <p className="text-sm text-rose-700">Question audio is unavailable. Please contact the interviewer.</p>
            )}

            <InterviewStage
                stream={stream}
                level={level}
                candidateName={interview.candidateName}
                endsAt={displayedPause === null ? interview.endsAt : null}
                requireAudio={interview.consent?.recordAudio}
                requireVideo={interview.consent?.recordVideo}
                onMediaState={setMediaReady}
                volume={volume}
                onVolume={setVolume}
                onChangeDevices={onChangeDevices}
                deviceChangeDisabled={controls?.hasSpeech}
                onLeave={() => setConfirmingLeave(true)}
                disabled={expired || busy || interview.awaitingQuestion || !question || !voiceMode || !canAnswer || !controls || controls.disabled}
                onSend={() => canAnswer && controls?.onSend()}
                activity={interviewerActivity}
                orb={orb}
            >
            {busy && pausedSeconds === null && <p role="status">{expired ? "Finishing the interview…" : "Preparing next question…"}</p>}

            {!expired && interview.voiceAvailable && question && !busy && !voiceMode && (
                <QuestionVoiceControls
                    state={voice.state}
                    notice={voice.notice}
                    autoPlay={voice.autoPlay}
                    onListen={voice.listen}
                    onStop={voice.stop}
                    onToggleAutoPlay={voice.toggleAutoPlay}
                />
            )}

            {!expired && interview.voiceAvailable && question && !busy && voiceMode && (voice.notice || (!voice.autoPlay && !voice.ready && voice.state === "idle")) && (
                <div className="space-y-2">
                    <p role="status" className="text-sm text-rose-700">{voice.notice ?? "Press Listen to hear the question."}</p>
                    <p className="text-sm">Your answer timer is paused until the question plays.</p>
                    <Button variant="outline" onClick={voice.listen}>Listen</Button>
                </div>
            )}

            {interview.awaitingQuestion && !busy && !expired ? (
                <Button className="w-full" onClick={onRetryQuestion}>
                    <RefreshCw aria-hidden="true" /> Get the next question
                </Button>
            ) : voiceMode && question && !busy ? (
                <div hidden={!interview.voiceAvailable || !!voice.notice}>
                <VoiceAnswerPanel
                    key={question.number}
                    deadline={deadline}
                    sessionLeft={Math.ceil((deadline - now) / 1000)}
                    expired={expired}
                    onTimeout={close}
                    reading={!canAnswer}
                    readingExpected={interview.voiceAvailable && voice.autoPlay}
                    canHear
                    paused={!mediaReady}
                    onInterrupt={voice.interrupt}
                    level={level}
                    stream={stream}
                    limits={limits}
                    showStage={false}
                    onControlsChange={receiveVoiceControls}
                    liveApi={liveApi}
                    transcribe={onTranscribe}
                    prepareRecording={prepareRecording}
                    onSubmit={onAnswer}
                    onRepeat={voice.listen}
                />
                </div>
            ) : question && !busy && !expired ? (
                <div className="space-y-2">
                    <p role="alert" className="text-sm text-rose-700">{stream === null
                        ? "A working microphone is required. Check your microphone permissions and devices to continue."
                        : "Voice processing is unavailable. Try the voice connection again or contact the interviewer."}</p>
                    {onChangeDevices && <Button variant="outline" onClick={onChangeDevices}>Check devices</Button>}
                    <Button variant="outline" onClick={onRetryQuestion}>Retry voice connection</Button>
                </div>
            ) : null}

            {expired && problem && !busy && <Button onClick={onFinish}>Retry finishing interview</Button>}
            </InterviewStage>
            {confirmingLeave && <footer className="call-leave-confirmation" role="alertdialog" aria-label="Leave interview confirmation">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span>Leave now? Your answers so far are still sent to the teacher.</span>
                        <span className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => setConfirmingLeave(false)}>Keep going</Button>
                            <Button size="sm" variant="destructive" disabled={busy} onClick={onFinish}>Leave interview</Button>
                        </span>
                    </div>
            </footer>}
        </div>
    );
}
