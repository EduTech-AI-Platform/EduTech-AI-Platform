import { useEffect, useState } from "react";
import { Button } from "@/shared/components/ui/button";
import type { CandidateInterview } from "../../types/interview.types";
import { formatDateTime } from "../../utils/format";
import { chooseTrack, playableUrl } from "../../utils/playback";
import { RecordingPlayer } from "../RecordingPlayer";

type Replay = NonNullable<CandidateInterview["replay"]>;

export function CandidateReplay({ replay }: { replay: Replay }) {
    const deadline = Date.parse(replay.expiresAt);
    const [expired, setExpired] = useState(() => !(deadline > Date.now()));
    const [copy, setCopy] = useState<"idle" | "copied" | "manual">("idle");
    useEffect(() => {
        const timer = window.setTimeout(() => setExpired(true), Math.max(0, deadline - Date.now()));
        return () => window.clearTimeout(timer);
    }, [deadline]);

    if (expired) return <p className="text-sm">Your replay access has expired.</p>;
    const preferred = chooseTrack(replay.media);
    if (!preferred) return null;
    const links = replay.media.filter(item => item.kind === preferred.kind)
        .sort((a, b) => (a.offsetMs ?? 0) - (b.offsetMs ?? 0))
        .map(item => new URL(playableUrl(item.url), window.location.origin).href);
    const copyLinks = async () => {
        try {
            await navigator.clipboard.writeText(links.join("\n"));
            setCopy("copied");
        } catch { setCopy("manual"); }
    };
    return (
        <section aria-label="Private replay" className="mt-6 space-y-3 border-t pt-4 text-sm">
            <h2 className="font-semibold">Your recording is available until {formatDateTime(replay.expiresAt)}</h2>
            <RecordingPlayer download={replay.download} media={replay.media} seek={null} onPosition={() => undefined} />
            <p>Save {links.length === 1 ? "your private link" : "the private links for all parts"} before closing or refreshing this page. Open saved links in this browser profile before access expires. Clearing cookies removes access.</p>
            <Button type="button" variant="outline" onClick={copyLinks}>
                {links.length === 1 ? "Copy private link" : "Copy all private links"}
            </Button>
            {copy === "copied" && <p role="status">Copied to clipboard.</p>}
            {copy === "manual" && <div className="space-y-2">
                <p>Open each part and bookmark it privately.</p>
                {links.map((href, i) => <a key={i} className="block underline" href={href} target="_blank" rel="noreferrer">Open part {i + 1}</a>)}
            </div>}
        </section>
    );
}
