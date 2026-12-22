import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TranscriptSegment } from "../types/interview.types";
import { activeSegmentIndex, playableUrl, toMediaSeconds, toTranscriptMs } from "./playback";

const SEGMENTS: TranscriptSegment[] = [
    { speaker: "INTERVIEWER", startMs: 0, endMs: 0, text: "First question" },
    { speaker: "CANDIDATE", startMs: 4000, endMs: 20000, text: "First answer" },
    { speaker: "INTERVIEWER", startMs: 21000, endMs: 21000, text: "Second question" },
];

describe("playback", () => {
    beforeEach(() => vi.stubEnv("VITE_API_URL", ""));
    afterEach(() => vi.unstubAllEnvs());
    it("turns the time of the recording into the time of the transcript and back using the offset of the track", () => {
        expect(toTranscriptMs(12.5, 800)).toBe(13300);
        expect(toMediaSeconds(13300, 800)).toBe(12.5);
        expect(toMediaSeconds(100, 800)).toBe(0);
        expect(toMediaSeconds(5000, -1500)).toBe(6.5);
    });

    it("finds the line that is being spoken at a moment", () => {
        expect(activeSegmentIndex(SEGMENTS, 0)).toBe(0);
        expect(activeSegmentIndex(SEGMENTS, 3999)).toBe(0);
        expect(activeSegmentIndex(SEGMENTS, 4000)).toBe(1);
        expect(activeSegmentIndex(SEGMENTS, 99999)).toBe(2);
        expect(activeSegmentIndex(SEGMENTS, -50)).toBe(-1);
    });

    it("keeps a path as it is when the web app and the gateway share an origin", () => {
        expect(playableUrl("/api/v1/interviews/media/x/AUDIO?exp=1&sig=a", undefined)).toBe("/api/v1/interviews/media/x/AUDIO?exp=1&sig=a");
        expect(playableUrl("/api/v1/interviews/media/x/AUDIO?exp=1&sig=a", "/api")).toBe("/api/v1/interviews/media/x/AUDIO?exp=1&sig=a");
    });

    it("sends the path to the gateway when the api address is absolute", () => {
        expect(playableUrl("/api/v1/interviews/media/x/AUDIO?exp=1", "https://gateway.example.test/api/"))
            .toBe("https://gateway.example.test/api/v1/interviews/media/x/AUDIO?exp=1");
    });

    it("leaves a link that already has an address alone", () => {
        expect(playableUrl("https://files.example.test/a.webm", "https://gateway.example.test/api")).toBe("https://files.example.test/a.webm");
    });
});
