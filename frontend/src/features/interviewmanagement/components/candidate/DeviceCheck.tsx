import { Camera, Loader2, Mic, Play, TriangleAlert } from "lucide-react";
import { useEffect, useRef } from "react";
import { Alert, AlertTitle } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { useMicLevel } from "../../hooks/useMicLevel";
import type { RecordingPhase } from "../../hooks/useSessionRecording";
import type { ConsentCode, ConsentItem } from "../../types/interview.types";

interface DeviceCheckProps {
    title: string;
    description: string;
    startLabel: string;
    phase: RecordingPhase;
    stream: MediaStream | null;
    showCamera: boolean;
    items: ConsentItem[];
    agreed: ConsentCode[];
    alreadyAgreed: boolean;
    busy: boolean;
    problem: string | null;
    onAgree: (code: ConsentCode, agreed: boolean) => void;
    onAllow: () => void;
    onStart: () => void;
}

const DEVICE_NOTICES: Record<"denied" | "missing" | "unsupported" | "unavailable", string> = {
    denied: "The camera or the microphone is blocked. Allow what is asked in the address bar of your browser, then try again.",
    missing: "No camera or microphone was found. Connect one and try again.",
    unsupported: "This browser cannot record. Use a recent Chrome, Edge or Firefox on a computer.",
    unavailable: "The camera or the microphone could not be opened. Close other apps that use them, then try again.",
};

const PERCENT = 100;

export function DeviceCheck(props: DeviceCheckProps) {
    const { title, description, startLabel, phase, stream, showCamera, items, agreed, alreadyAgreed, busy, problem } = props;
    const video = useRef<HTMLVideoElement>(null);
    const level = useMicLevel(stream);
    const ready = phase === "ready";
    const failed = phase === "denied" || phase === "missing" || phase === "unsupported" || phase === "unavailable";
    const everythingAgreed = alreadyAgreed || items.every((item) => agreed.includes(item.code));

    useEffect(() => {
        if (video.current) video.current.srcObject = stream;
    }, [stream]);

    return (
        <div className="space-y-5">
            <header className="space-y-1 text-center">
                <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
                <p className="text-sm text-slate-600">{description}</p>
            </header>

            {showCamera && (
                <div className="overflow-hidden rounded-lg border bg-slate-900">
                    {stream ? (
                        <video ref={video} autoPlay muted playsInline aria-label="Your camera" className="aspect-video w-full -scale-x-100 object-cover" />
                    ) : (
                        <div className="flex aspect-video items-center justify-center text-slate-400">
                            <Camera className="size-10" aria-hidden="true" />
                        </div>
                    )}
                </div>
            )}

            <div className="flex items-center gap-3 text-sm">
                <Mic className="size-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <div
                    role="meter"
                    aria-label="Microphone level"
                    aria-valuemin={0}
                    aria-valuemax={PERCENT}
                    aria-valuenow={Math.round(level * PERCENT)}
                    className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200"
                >
                    <div className="h-full bg-emerald-600 transition-[width] duration-100" style={{ width: `${level * PERCENT}%` }} />
                </div>
            </div>

            {failed && (
                <Alert variant="destructive">
                    <TriangleAlert aria-hidden="true" />
                    <AlertTitle>{DEVICE_NOTICES[phase]}</AlertTitle>
                </Alert>
            )}
            {problem && <p role="alert" className="text-sm text-rose-700">{problem}</p>}

            {!alreadyAgreed && items.length > 0 && (
                <fieldset className="space-y-2">
                    <legend className="mb-1 text-sm font-medium">Please agree to each of these to start</legend>
                    {items.map((item) => (
                        <label key={item.code} className="flex items-start gap-3 rounded-md border bg-slate-50 p-3 text-sm">
                            <Checkbox
                                checked={agreed.includes(item.code)}
                                onCheckedChange={(checked) => props.onAgree(item.code, checked === true)}
                                aria-label={item.text}
                            />
                            <span className="whitespace-pre-wrap">{item.text}</span>
                        </label>
                    ))}
                </fieldset>
            )}

            {ready ? (
                <Button className="w-full" size="lg" disabled={!everythingAgreed || busy} onClick={props.onStart}>
                    {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Play aria-hidden="true" />}
                    {startLabel}
                </Button>
            ) : (
                <Button className="w-full" size="lg" disabled={phase === "requesting" || phase === "unsupported"} onClick={props.onAllow}>
                    {phase === "requesting" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Camera aria-hidden="true" />}
                    {phase === "requesting" ? "Waiting for your permission..." : showCamera ? "Allow camera and microphone" : "Allow microphone"}
                </Button>
            )}
        </div>
    );
}
