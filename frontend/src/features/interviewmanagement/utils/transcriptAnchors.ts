import type { TranscriptSegment } from "../types/interview.types";

export function segmentElementId(index: number): string {
    return `segment-${index}`;
}

export function segmentIndexOf(segments: TranscriptSegment[], quote: string): number {
    return segments.findIndex((segment) => segment.speaker === "CANDIDATE" && segment.text.includes(quote));
}
