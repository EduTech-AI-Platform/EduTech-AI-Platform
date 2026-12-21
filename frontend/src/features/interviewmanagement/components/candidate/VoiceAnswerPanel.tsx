import { Clock, Loader2, Mic } from "lucide-react";
import { useEffect } from "react";
import { useVoiceTurn, type TurnLimits } from "../../hooks/useVoiceTurn";
import type { AnswerMeta, Dictation } from "../../types/interview.types";
import { InterviewStage } from "./InterviewStage";
import type { InterviewerActivity } from "../../utils/interviewerMedia";

export interface VoiceSubmitControls {
    disabled: boolean;
    hasSpeech?: boolean;
    processing?: boolean;
    onSend: () => void;
    activity: InterviewerActivity;
}

interface VoiceAnswerPanelProps {
    deadline?: number;
    sessionLeft?: number;
    expired?: boolean;
    onTimeout?: () => void;
    onInterrupt?: () => void;
    reading: boolean;
    readingExpected: boolean;
    paused?: boolean;
    canHear: boolean;
    level: number;
    stream?: MediaStream | null;
    limits: TurnLimits;
    liveApi?: import("../../utils/liveDictation").LiveApi;
    transcribe: (audio: Blob) => Promise<Dictation>;
    prepareRecording?: () => Promise<void>;
    onSubmit: (text: string, meta: AnswerMeta, saved?: Promise<boolean>) => void;
    onRepeat: () => void;
    onFallback?: (reason: string, draft?: string) => void;
    showStage?: boolean;
    onControlsChange?: (controls: VoiceSubmitControls | null) => void;
}

const SECONDS_PER_MINUTE = 60;
const WARNING_SHARE = 0.2;

function clock(seconds: number): string {
    return `${Math.floor(seconds / SECONDS_PER_MINUTE)}:${String(seconds % SECONDS_PER_MINUTE).padStart(2, "0")}`;
}

export function VoiceAnswerPanel(props: VoiceAnswerPanelProps) {
    const turn = useVoiceTurn(props);
    const { limits, level } = props;
    const sessionLeft = props.sessionLeft ?? Infinity;
    const remaining = Math.max(0, Math.min(limits.answerLimitSeconds + turn.extension - turn.elapsed, sessionLeft));
    const extra = Math.min(limits.extensionSeconds ?? 0, sessionLeft - remaining);
    const urgent = remaining <= limits.answerLimitSeconds * WARNING_SHARE;
    const answering = !props.expired && turn.phase === "answering";
    const silent = answering && props.canHear && turn.silentFor >= limits.silencePromptSeconds;
    const activity = props.reading ? "speaking" : answering ? "listening" : "thinking";
    const disabled = !!props.paused || !answering || props.reading;
    const processing = turn.phase === "transcribing";
    const { onControlsChange } = props;
    useEffect(() => {
        onControlsChange?.({ disabled, processing, hasSpeech: turn.spoke, onSend: turn.done, activity });
        return () => onControlsChange?.(null);
    }, [onControlsChange, disabled, processing, turn.done, turn.spoke, activity]);

    return (
        <div className="space-y-3">
            {props.showStage !== false && <InterviewStage stream={props.stream} level={level} disabled={disabled} onSend={turn.done} activity={activity} />}
            <div className="turn-content">
            <div className="turn-status">
                <p role="status" className="flex items-center gap-2 font-medium">
                    {turn.phase === "transcribing" ? (
                        <><Loader2 className="size-4 animate-spin" aria-hidden="true" /> Processing your answer…</>
                    ) : turn.phase === "failed" ? (
                        <><Mic className="size-4 text-rose-600" aria-hidden="true" /> Voice answer paused.</>
                    ) : props.expired ? (
                        <>Finishing the interview...</>
                    ) : answering ? (
                        <><Mic className="size-4 text-rose-600" aria-hidden="true" /> Your turn</>
                    ) : (
                        <><Loader2 className="size-4 animate-spin" aria-hidden="true" /> Interviewer speaking</>
                    )}
                </p>
                {answering && !props.reading && (
                    <div className={`shrink-0 rounded-lg border px-4 py-2 ${urgent ? "border-amber-400 bg-amber-50 text-amber-900" : "border-sky-200 bg-sky-50 text-slate-800"}`} role="timer" data-urgent={urgent} data-final={remaining <= 10}>
                        <span className="flex items-center gap-1.5 text-xs font-medium"><Clock className="size-3.5" aria-hidden="true" />Answer time left</span>{" "}
                        <span className="block text-2xl font-bold leading-tight tabular-nums">{clock(remaining)}</span>
                    </div>
                )}
            </div>

            {!disabled && !turn.extension && remaining > 0 && remaining <= 30 && extra > 0 && (
                <div className="flex flex-col items-center gap-1">
                    <button type="button" className="prejoin-secondary" onClick={turn.extend}>Add {extra} {extra === 1 ? "second" : "seconds"}</button>
                    <p className="text-xs text-slate-600">Once per answer · Added automatically if you’re still speaking in the last 3 seconds.</p>
                </div>
            )}
            {answering && turn.extension > 0 && <p className="text-sm text-sky-700" role="status">
                {turn.extension} extra {turn.extension === 1 ? "second" : "seconds"} added.
            </p>}
            {answering && !turn.extension && extra <= 0 && remaining <= 10 && remaining > 0 && (
                <p className="text-sm text-amber-800">Please wrap up your answer.</p>
            )}
            {silent && <p role="alert" className="text-sm text-amber-800">I did not hear anything. Say so if you want me to repeat the question.</p>}
            {turn.phase === "failed" && <div className="flex flex-wrap gap-2">
                {props.expired && <button type="button" className="prejoin-secondary" onClick={props.onTimeout}>Finish without the last answer</button>}
                {!(props.expired && turn.failureKind === "recording") && <button type="button" className="prejoin-secondary" disabled={props.paused} onClick={turn.retry}>{turn.failureKind === "recording" ? "Record answer again" : turn.failureKind === "limit" ? "Retry voice processing" : "Retry transcription"}</button>}
            </div>}
            {turn.notice && <p role="alert" className="text-sm text-rose-700">{turn.notice}</p>}

            </div>
        </div>
    );
}
