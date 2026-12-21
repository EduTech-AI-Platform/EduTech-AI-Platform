import { useEffect, useRef, useState } from "react";
import type { ReportMedia } from "../types/interview.types";
import { chooseTrack, playableUrl, toMediaSeconds, toTranscriptMs } from "../utils/playback";

export interface SeekRequest {
    milliseconds: number;
    nonce: number;
}

interface RecordingPlayerProps {
    media: ReportMedia[];
    download?: boolean;
    speed?: number;
    showSpeed?: boolean;
    seek: SeekRequest | null;
    onPosition: (transcriptMs: number) => void;
}

const timeLabel = (seconds: number) =>
    Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");

export function RecordingPlayer({ media, seek, onPosition, download = false, speed: rate, showSpeed }: RecordingPlayerProps) {
    const [selectedSpeed, setSpeed] = useState(1);
    const speed = rate ?? (showSpeed ? selectedSpeed : undefined);
    const element = useRef<HTMLVideoElement>(null);
    const [unbounded, setUnbounded] = useState<string>();
    const [position, setPosition] = useState(0);
    const [selection, setSelection] = useState<{ url: string; seekNonce: number | null } | null>(null);
    const continuePlaying = useRef(false);
    const lastSeek = useRef<number | null>(null);
    const pendingSeek = useRef<{ url: string; seconds: number } | null>(null);
    const preferred = chooseTrack(media);
    const playlist = media.filter(item => item.kind === preferred?.kind).sort((a, b) => (a.offsetMs ?? 0) - (b.offsetMs ?? 0));
    const requested = seek ? playlist.filter(item => (item.offsetMs ?? 0) <= seek.milliseconds).at(-1) ?? playlist[0] : null;
    const selected = selection && selection.seekNonce === (seek?.nonce ?? null) ? playlist.find(item => item.url === selection.url) : null;
    const track = selected ?? requested ?? preferred;
    const offset = track?.offsetMs ?? 0;
    const trackUrl = track?.url;

    useEffect(() => {
        if (seek && seek.nonce !== lastSeek.current && trackUrl && element.current) {
            lastSeek.current = seek.nonce;
            const seconds = toMediaSeconds(seek.milliseconds, offset);
            pendingSeek.current = { url: trackUrl, seconds };
            element.current.currentTime = seconds;
        }
    }, [seek, offset, trackUrl]);

    useEffect(() => {
        if (element.current && speed) element.current.playbackRate = speed;
    }, [speed, trackUrl]);

    if (!track) return <p className="text-sm text-muted-foreground">There is no recording of this interview.</p>;

    const measureLength = () => {
        const player = element.current;
        if (player && speed) player.playbackRate = speed;
        if (player && pendingSeek.current?.url === track.url) {
            player.currentTime = pendingSeek.current.seconds;
            pendingSeek.current = null;
        }
        if (player && continuePlaying.current) {
            continuePlaying.current = false;
            void player.play()?.catch(() => undefined);
        }
        setUnbounded(player && !Number.isFinite(player.duration) ? track.url : undefined);
        setPosition(player?.currentTime ?? 0);
    };
    const update = () => {
        const player = element.current;
        if (!player) return;
        if (unbounded === track.url) setPosition(player.currentTime);
        onPosition(toTranscriptMs(player.currentTime, offset));
    };

    return (
        <div className="space-y-2">
        {playlist.length > 1 && <label className="flex items-center gap-2 text-sm">{"Recording part"}
            <select aria-label={"Recording part"} value={track.url} onChange={event => { pendingSeek.current = null; setSelection({ url: event.target.value, seekNonce: seek?.nonce ?? null }); }}>
                {playlist.map((item, index) => <option key={item.url} value={item.url}>{"Part"} {index + 1}</option>)}
            </select>
        </label>}
        <video
            ref={element}
            key={track.url}
            controls
            controlsList={download ? undefined : "nodownload"}
            preload={seek || selected ? "metadata" : "none"}
            playsInline
            aria-label="Recording of the interview"
            className={track.kind === "VIDEO" ? "aspect-video w-full rounded-lg bg-slate-900" : "h-12 w-full"}
            src={playableUrl(track.url)}
            onLoadedMetadata={measureLength}
            onTimeUpdate={update}
            onRateChange={event => {
                if (showSpeed && event.currentTarget.readyState > 0) setSpeed(event.currentTarget.playbackRate);
            }}
            onEnded={() => {
                const next = playlist[playlist.findIndex(item => item.url === track.url) + 1];
                if (next) { continuePlaying.current = true; pendingSeek.current = null; setSelection({ url: next.url, seekNonce: seek?.nonce ?? null }); }
            }}
        />
        {unbounded === track.url && !!track.durationMs && track.durationMs > 0 &&
            <div className="flex items-center gap-2 text-xs tabular-nums">
                <span>{timeLabel(position)}</span>
                <input type="range" aria-label="Seek recording" className="min-w-0 flex-1 accent-primary"
                    min={0} max={track.durationMs / 1000} step={0.1} value={position}
                    aria-valuetext={timeLabel(position)} onChange={event => {
                        const seconds = event.currentTarget.valueAsNumber;
                        if (element.current) element.current.currentTime = seconds;
                        setPosition(seconds);
                    }} />
                <span>{timeLabel(track.durationMs / 1000)}</span>
            </div>}
        {showSpeed && <label className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
            Playback speed
            <select aria-label="Playback speed" className="h-8 rounded-md border bg-card px-2 font-semibold text-primary" value={speed}
                onChange={event => {
                    const rate = Number(event.target.value);
                    setSpeed(rate);
                    if (element.current) element.current.playbackRate = rate;
                }}>
                {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map(rate => <option key={rate} value={rate}>{rate}×</option>)}
            </select>
        </label>}
        </div>
    );
}
