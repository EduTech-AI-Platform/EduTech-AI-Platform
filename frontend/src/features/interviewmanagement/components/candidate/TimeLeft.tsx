import { Clock } from "lucide-react";
import { useEffect, useState } from "react";

interface TimeLeftProps {
    endsAt: string | null;
    pausedSeconds?: number | null;
}

const TICK_MS = 1000;
const SECONDS_PER_MINUTE = 60;
const WARNING_SECONDS = 5 * SECONDS_PER_MINUTE;

function secondsUntil(endsAt: string, now: number): number {
    return Math.max(0, Math.ceil((new Date(endsAt).getTime() - now) / TICK_MS));
}

function format(seconds: number): string {
    const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
    return `${minutes}:${String(seconds % SECONDS_PER_MINUTE).padStart(2, "0")}`;
}

export function TimeLeft({ endsAt, pausedSeconds }: TimeLeftProps) {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        if (!endsAt) return undefined;
        const timer = window.setInterval(() => setNow(Date.now()), TICK_MS);
        return () => window.clearInterval(timer);
    }, [endsAt]);

    const seconds = pausedSeconds ?? (endsAt ? secondsUntil(endsAt, now) : null);
    if (seconds === null) return null;
    const over = seconds === 0;
    const urgent = !over && seconds <= WARNING_SECONDS;
    return (
        <p
            className={`flex items-center gap-1.5 text-sm ${over || urgent ? "font-medium text-amber-700" : "text-slate-600"}`}
            role="timer"
        >
            <Clock className="size-4" aria-hidden="true" />
            {pausedSeconds != null ? `Paused · ${format(seconds)}` : over ? "Time is up. Closing the interview." : `Time left ${format(seconds)}`}
        </p>
    );
}
