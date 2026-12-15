import { Loader2, Mic, Square } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { MAX_RECORDING_SECONDS, type DictationState } from "../../hooks/useDictation";
import { formatOffset } from "../../utils/report";

const MS_PER_SECOND = 1000;

interface DictationControlsProps {
    state: DictationState;
    seconds: number;
    notice: string | null;
    disabled: boolean;
    onStart: () => void;
    onStop: () => void;
}

export function DictationControls({ state, seconds, notice, disabled, onStart, onStop }: DictationControlsProps) {
    return (
        <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
                {state === "recording" ? (
                    <Button size="sm" variant="destructive" onClick={onStop}>
                        <Square aria-hidden="true" /> Stop and write it down
                    </Button>
                ) : (
                    <Button size="sm" variant="outline" disabled={disabled || state === "transcribing"} onClick={onStart}>
                        {state === "transcribing" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Mic aria-hidden="true" />}
                        {state === "transcribing" ? "Writing it down..." : "Dictate"}
                    </Button>
                )}
                {state === "recording" && (
                    <span role="status" className="text-xs text-slate-600">
                        Recording {formatOffset(seconds * MS_PER_SECOND)} of {formatOffset(MAX_RECORDING_SECONDS * MS_PER_SECOND)}
                    </span>
                )}
            </div>
            {notice && <p role="status" className="text-xs text-slate-600">{notice}</p>}
        </div>
    );
}
