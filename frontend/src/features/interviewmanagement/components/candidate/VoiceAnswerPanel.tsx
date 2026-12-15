import { CheckCheck, Clock, Loader2, Mic, Repeat2, Keyboard } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { useVoiceTurn, type TurnLimits } from "../../hooks/useVoiceTurn";
import type { AnswerMeta } from "../../types/interview.types";

interface VoiceAnswerPanelProps {
    reading: boolean;
    readingExpected: boolean;
    canHear: boolean;
    level: number;
    limits: TurnLimits;
    transcribe: (audio: Blob) => Promise<string>;
    onSubmit: (text: string, meta: AnswerMeta) => void;
    onRepeat: () => void;
    onFallback: (reason: string) => void;
}

const SECONDS_PER_MINUTE = 60;
const WARNING_SHARE = 0.2;
const PERCENT = 100;

function clock(seconds: number): string {
    return `${Math.floor(seconds / SECONDS_PER_MINUTE)}:${String(seconds % SECONDS_PER_MINUTE).padStart(2, "0")}`;
}

export function VoiceAnswerPanel(props: VoiceAnswerPanelProps) {
    const turn = useVoiceTurn(props);
    const { limits, level } = props;
    const remaining = Math.max(0, limits.answerLimitSeconds - turn.elapsed);
    const urgent = remaining <= limits.answerLimitSeconds * WARNING_SHARE;
    const answering = turn.phase === "answering";
    const repeatsLeft = limits.maxRepeats === null ? null : Math.max(0, limits.maxRepeats - turn.repeats);
    const canRepeat = props.readingExpected && repeatsLeft !== 0 && turn.phase !== "transcribing";
    const silent = answering && props.canHear && turn.silentFor >= limits.silencePromptSeconds;

    return (
        <div className="space-y-3 rounded-lg border bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-3 text-sm">
                <p role="status" className="flex items-center gap-2 font-medium">
                    {turn.phase === "transcribing" ? (
                        <><Loader2 className="size-4 animate-spin" aria-hidden="true" /> Writing down your answer...</>
                    ) : answering ? (
                        <><Mic className="size-4 text-rose-600" aria-hidden="true" /> Listening. Speak your answer.</>
                    ) : (
                        <><Loader2 className="size-4 animate-spin" aria-hidden="true" /> The interviewer is asking the question...</>
                    )}
                </p>
                {turn.elapsed > 0 && (
                    <p className={`flex items-center gap-1.5 ${urgent ? "font-medium text-amber-700" : "text-slate-600"}`} role="timer">
                        <Clock className="size-4" aria-hidden="true" /> Answer time left {clock(remaining)}
                    </p>
                )}
            </div>

            {props.canHear && (
                <div
                    role="meter"
                    aria-label="Your voice level"
                    aria-valuemin={0}
                    aria-valuemax={PERCENT}
                    aria-valuenow={Math.round(level * PERCENT)}
                    className="h-2 overflow-hidden rounded-full bg-slate-200"
                >
                    <div className="h-full bg-emerald-600 transition-[width] duration-100" style={{ width: `${level * PERCENT}%` }} />
                </div>
            )}

            {silent && <p role="alert" className="text-sm text-amber-800">I did not hear anything. Do you want me to repeat the question?</p>}
            {turn.notice && <p role="alert" className="text-sm text-rose-700">{turn.notice}</p>}

            <div className="flex flex-wrap items-center gap-2">
                <Button onClick={turn.done} disabled={!answering || !turn.spoke}>
                    <CheckCheck aria-hidden="true" /> I am done answering
                </Button>
                {props.readingExpected && (
                    <Button variant="outline" onClick={turn.repeat} disabled={!canRepeat}>
                        <Repeat2 aria-hidden="true" /> Repeat the question{repeatsLeft === null ? "" : ` (${repeatsLeft} left)`}
                    </Button>
                )}
                <Button variant="ghost" className="ml-auto text-slate-600" onClick={() => props.onFallback("")}>
                    <Keyboard aria-hidden="true" /> Type instead
                </Button>
            </div>
        </div>
    );
}
