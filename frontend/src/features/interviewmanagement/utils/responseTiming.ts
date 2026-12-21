type Turn = { sent: number; transcript: number; request?: number; response?: number }
let current: Turn | undefined

export function transcriptReady(sent: number) {
    current = { sent, transcript: performance.now() }
}

export function answerRequest() {
    if (current) current.request ??= performance.now()
}

export function answerResponse() {
    if (current?.request !== undefined) current.response ??= performance.now()
}

export function clearResponseTiming() {
    current = undefined
}

export function playbackStarted() {
    const turn = current
    if (!turn || turn.response === undefined || turn.request === undefined) return
    clearResponseTiming()
    if (typeof performance.measure !== "function") return
    const end = performance.now()
    const { sent, transcript, request, response } = turn
    try {
        performance.measure("interview.send-to-playback", {
            start: sent, end,
            detail: {
                transcriptionMs: transcript - sent,
                recordingFlushMs: request - transcript,
                answerRequestMs: response - request,
                playbackSetupMs: end - response,
            },
        })
    } catch {
        return
    }
}
