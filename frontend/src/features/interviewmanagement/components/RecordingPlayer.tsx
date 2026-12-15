import { useEffect, useRef } from "react";
import type { ReportMedia } from "../types/interview.types";
import { chooseTrack, playableUrl, toMediaSeconds, toTranscriptMs } from "../utils/playback";

export interface SeekRequest {
    milliseconds: number;
    nonce: number;
}

interface RecordingPlayerProps {
    media: ReportMedia[];
    seek: SeekRequest | null;
    onPosition: (transcriptMs: number) => void;
}

const FAR_AWAY = 1e101;

export function RecordingPlayer({ media, seek, onPosition }: RecordingPlayerProps) {
    const element = useRef<HTMLVideoElement>(null);
    const measuring = useRef(false);
    const track = chooseTrack(media);
    const offset = track?.offsetMs ?? 0;

    useEffect(() => {
        if (seek && element.current) element.current.currentTime = toMediaSeconds(seek.milliseconds, offset);
    }, [seek, offset]);

    if (!track) return <p className="text-sm text-muted-foreground">There is no recording of this interview.</p>;

    const measureLength = () => {
        const player = element.current;
        if (player && player.duration === Infinity) {
            measuring.current = true;
            player.currentTime = FAR_AWAY;
        }
    };
    const update = () => {
        const player = element.current;
        if (!player) return;
        if (measuring.current) {
            measuring.current = false;
            player.currentTime = 0;
            return;
        }
        onPosition(toTranscriptMs(player.currentTime, offset));
    };

    return (
        <video
            ref={element}
            key={track.url}
            controls
            preload="metadata"
            playsInline
            aria-label="Recording of the interview"
            className={track.kind === "VIDEO" ? "aspect-video w-full rounded-lg bg-slate-900" : "h-12 w-full"}
            src={playableUrl(track.url)}
            onLoadedMetadata={measureLength}
            onTimeUpdate={update}
        />
    );
}
