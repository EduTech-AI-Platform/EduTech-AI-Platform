import type { InterviewReport } from "../types/interview.types";

export const QUOTE = "I would measure the query first and then add an index";

export const REPORT: InterviewReport = {
    sessionId: "7d0a6a64-5e0b-4cc2-9a8b-0c1f4a3d9e21",
    status: "PENDING_REVIEW",
    owner: true,
    reportStatus: "DONE",
    lastError: null,
    model: "gemini-2.5-flash",
    generatedAt: "2026-12-09T09:20:00Z",
    version: 3,
    language: "en",
    rubric: {
        rubric: "5f1d3c7a-8a2e-4b6f-9d14-2c7e0a6b9f31",
        version: 2,
        title: "Backend developer, junior",
        criteria: [
            { key: "TECH", name: "Technical accuracy", description: "", maxScore: 5, levels: [] },
            { key: "COMM", name: "Clear communication", description: "", maxScore: 5, levels: [] },
        ],
    },
    ai: {
        criteria: [
            { key: "TECH", score: 4, levelLabel: "Good", rationale: "Measures before optimising.", evidence: [{ quote: QUOTE, startMs: 95_000 }] },
            { key: "COMM", score: 3, levelLabel: "Fair", rationale: "Answers directly but skips a step.", evidence: [] },
        ],
        summary: "Solid fundamentals with room to explain trade-offs.",
        strengths: ["Measures before changing anything"],
        concerns: ["Little detail on caching"],
        language: "en",
        notes: ["The recording expired, so the report uses the transcript only."],
    },
    review: null,
    transcript: [
        { speaker: "INTERVIEWER", startMs: 5_000, endMs: 5_000, text: "How would you speed up a slow query?" },
        { speaker: "CANDIDATE", startMs: 5_000, endMs: 95_000, text: `Honestly, ${QUOTE} that the join uses.` },
        { speaker: "INTERVIEWER", startMs: 96_000, endMs: 96_000, text: "What about caching?" },
    ],
    score100: null,
    rank: null,
    decidedAt: null,
    autoApproved: false,
};
