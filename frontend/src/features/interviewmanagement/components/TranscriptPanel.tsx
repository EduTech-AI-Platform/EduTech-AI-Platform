import { Bot, User } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import type { EvidenceSelection, TranscriptSegment } from "../types/interview.types";
import { formatOffset } from "../utils/report";
import { segmentElementId, segmentIndexOf } from "../utils/transcriptAnchors";

interface TranscriptPanelProps {
    segments: TranscriptSegment[];
    selected?: EvidenceSelection | null;
    activeIndex?: number;
    onSeek?: (milliseconds: number) => void;
}

function SegmentText({ text, quote }: { text: string; quote: string | null }) {
    const start = quote === null ? -1 : text.indexOf(quote);
    if (quote === null || start < 0) {
        return <>{text}</>;
    }
    return (
        <>
            {text.slice(0, start)}
            <mark className="rounded bg-amber-200 px-0.5">{quote}</mark>
            {text.slice(start + quote.length)}
        </>
    );
}

const SPEAKER_LABELS = { INTERVIEWER: "Interviewer", CANDIDATE: "Candidate", OTHER: "Other" } as const;

export function TranscriptPanel({ segments, selected = null, activeIndex = -1, onSeek }: TranscriptPanelProps) {
    if (segments.length === 0) {
        return <p className="text-sm text-muted-foreground">There is no transcript yet.</p>;
    }
    const highlighted = selected ? segmentIndexOf(segments, selected.quote) : -1;
    return (
        <ol className="space-y-3">
            {segments.map((segment, index) => {
                const interviewer = segment.speaker === "INTERVIEWER";
                return (
                    <li key={`${index}-${segment.startMs}`} id={segmentElementId(index)} className={cn("flex gap-2 rounded-lg", index === highlighted && "ring-2 ring-amber-300 ring-offset-4", index === activeIndex && "ring-2 ring-sky-400 ring-offset-2")}>
                        {interviewer
                            ? <Bot className="mt-1 size-4 shrink-0 text-violet-600" aria-label={SPEAKER_LABELS[segment.speaker]} />
                            : <User className="mt-1 size-4 shrink-0 text-sky-600" aria-label={SPEAKER_LABELS[segment.speaker]} />}
                        <p className={cn("min-w-0 flex-1 whitespace-pre-wrap rounded-lg px-3 py-2 text-sm", interviewer ? "bg-violet-50" : "bg-sky-50")}>
                            {onSeek ? (
                                <button type="button" className="mr-2 text-xs text-sky-700 underline" aria-label={`Play from ${formatOffset(segment.startMs)}`} onClick={() => onSeek(segment.startMs)}>
                                    {formatOffset(segment.startMs)}
                                </button>
                            ) : (
                                <span className="mr-2 text-xs text-muted-foreground">{formatOffset(segment.startMs)}</span>
                            )}
                            <SegmentText text={segment.text} quote={index === highlighted && selected ? selected.quote : null} />
                        </p>
                    </li>
                );
            })}
        </ol>
    );
}
