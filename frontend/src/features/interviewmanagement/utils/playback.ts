import type { ReportMedia, TranscriptSegment } from "../types/interview.types";

const MS_PER_SECOND = 1000;
const API_PREFIX = /^\/api/;
const ABSOLUTE = /^https?:/;

export function playableUrl(path: string, apiUrl: string | undefined = import.meta.env.VITE_API_URL): string {
    if (ABSOLUTE.test(path) || !apiUrl || !ABSOLUTE.test(apiUrl)) return path;
    return apiUrl.replace(/\/+$/, "") + path.replace(API_PREFIX, "");
}

export function toTranscriptMs(currentSeconds: number, offsetMs: number): number {
    return Math.round(currentSeconds * MS_PER_SECOND) + offsetMs;
}

export function toMediaSeconds(transcriptMs: number, offsetMs: number): number {
    return Math.max(0, (transcriptMs - offsetMs) / MS_PER_SECOND);
}

export function activeSegmentIndex(segments: TranscriptSegment[], transcriptMs: number): number {
    let active = -1;
    segments.forEach((segment, index) => {
        if (segment.startMs <= transcriptMs) active = index;
    });
    return active;
}

export function chooseTrack(media: ReportMedia[]): ReportMedia | null {
    return media.find((item) => item.kind === "VIDEO") ?? media.find((item) => item.kind === "AUDIO") ?? null;
}
