import { afterEach, expect, it, vi } from "vitest"
import { transcriptReady, answerRequest, answerResponse, playbackStarted, clearResponseTiming } from "./responseTiming"

afterEach(() => { clearResponseTiming(); vi.unstubAllGlobals() })

it("counts waiting through a retry and measures only the first new playback", () => {
    let now = 300
    const measure = vi.fn()
    vi.stubGlobal("performance", { now: () => now, measure })
    transcriptReady(100)
    now = 400
    answerRequest()
    playbackStarted()
    now = 1000
    answerRequest()
    now = 2100
    answerResponse()
    now = 3100
    playbackStarted()
    playbackStarted()
    expect(measure).toHaveBeenCalledTimes(1)
    expect(measure).toHaveBeenCalledWith("interview.send-to-playback", {
        start: 100, end: 3100,
        detail: { transcriptionMs: 200, recordingFlushMs: 100, answerRequestMs: 1700, playbackSetupMs: 1000 },
    })
})
