import { Loader2, Square, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import type { VoiceState } from "../../hooks/useQuestionVoice";

interface QuestionVoiceControlsProps {
    state: VoiceState;
    notice: string | null;
    autoPlay: boolean;
    onListen: () => void;
    onStop: () => void;
    onToggleAutoPlay: () => void;
}

export function QuestionVoiceControls({ state, notice, autoPlay, onListen, onStop, onToggleAutoPlay }: QuestionVoiceControlsProps) {
    return (
        <div className="space-y-1 pl-12">
            <div className="flex flex-wrap items-center gap-2">
                {state === "playing" ? (
                    <Button size="sm" variant="outline" onClick={onStop}>
                        <Square aria-hidden="true" /> Stop
                    </Button>
                ) : (
                    <Button size="sm" variant="outline" disabled={state === "loading"} onClick={onListen}>
                        {state === "loading" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
                        {state === "loading" ? "Preparing the voice..." : "Listen"}
                    </Button>
                )}
                <Button size="sm" variant="ghost" className="text-slate-600" aria-pressed={autoPlay} onClick={onToggleAutoPlay}>
                    {autoPlay ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
                    Read questions aloud: {autoPlay ? "on" : "off"}
                </Button>
            </div>
            {notice && <p role="status" className="text-xs text-slate-600">{notice}</p>}
        </div>
    );
}
