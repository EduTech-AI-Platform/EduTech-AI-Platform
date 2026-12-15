import { describe, expect, it } from "vitest";
import type { AiReport, TranscriptTurn } from "../../types/interview.types";
import { buildAiReport, buildRubricSnapshot, buildTranscript, rankOf, score100Of } from "./demoScript";

const START = "2026-12-08T10:00:00.000Z";
const ASKED = "2026-12-08T10:00:05.000Z";
const ANSWERED = "2026-12-08T10:01:30.000Z";
const LONG_ANSWER = "I moved the export to a background job and paged the queries. The export for two hundred thousand orders went from a timeout to forty seconds.";
const SHORT_ANSWER = "Not sure.";
const ASKED_OFFSET_MS = 5_000;
const ANSWERED_OFFSET_MS = 90_000;
const CRITERIA_IN_THE_RUBRIC = 4;

function turn(number: number, answer: string | null): TranscriptTurn {
    return { number, question: `Question ${number}`, answer, askedAt: ASKED, answeredAt: answer ? ANSWERED : null, score: null, feedback: null };
}

function reportWith(scores: number[]): AiReport {
    return {
        criteria: scores.map((score, position) => ({ key: `C${position}`, score, levelLabel: null, rationale: "", evidence: [] })),
        summary: "",
        strengths: [],
        concerns: [],
        language: "en",
        notes: [],
    };
}

describe("demo scoring", () => {
    it("averages the scores against the top of the scale", () => {
        expect(score100Of(reportWith([4, 2, 3]))).toBe(60);
        expect(score100Of(reportWith([5, 5]))).toBe(100);
    });

    it("gives no score when no criterion could be scored", () => {
        expect(score100Of(reportWith([]))).toBeNull();
        expect(rankOf(null)).toBeNull();
    });

    it("ranks by score", () => {
        expect([95, 85, 84, 70, 69, 50, 49].map(rankOf)).toEqual(["A", "A", "B", "B", "C", "C", "D"]);
    });

    it("quotes a whole sentence that really is in the answer", () => {
        const report = buildAiReport([turn(1, LONG_ANSWER), turn(2, LONG_ANSWER)], 2);

        expect(report.criteria).toHaveLength(CRITERIA_IN_THE_RUBRIC);
        for (const criterion of report.criteria) {
            expect(criterion.evidence).toHaveLength(1);
            expect(LONG_ANSWER).toContain(criterion.evidence[0].quote);
        }
    });

    it("does not score a criterion whose answer is too short to quote and says so as a concern", () => {
        const report = buildAiReport([turn(1, SHORT_ANSWER)], 3);

        expect(report.criteria).toHaveLength(0);
        expect(report.concerns).toHaveLength(CRITERIA_IN_THE_RUBRIC);
        expect(report.concerns[0]).toContain("Not enough evidence");
    });

    it("rates a longer answer higher than a thin one", () => {
        const thin = buildAiReport([turn(1, "I would just try things until it works somehow.")], 1);
        const rich = buildAiReport([turn(1, LONG_ANSWER.repeat(2))], 1);

        expect(rich.criteria[0].score).toBeGreaterThan(thin.criteria[0].score);
    });

    it("lists the rubric as the backend does, with its levels", () => {
        const rubric = buildRubricSnapshot();

        expect(rubric.criteria.map((criterion) => criterion.key)).toEqual([
            "TECHNICAL_ACCURACY", "DEPTH_OF_UNDERSTANDING", "PRACTICAL_EXPERIENCE", "COMMUNICATION",
        ]);
        expect(rubric.criteria.every((criterion) => criterion.levels.length === 3 && criterion.maxScore === 5)).toBe(true);
    });

    it("turns the turns into interviewer and candidate segments with offsets from the start", () => {
        const segments = buildTranscript([turn(1, LONG_ANSWER), turn(2, null)], START);

        expect(segments.map((segment) => segment.speaker)).toEqual(["INTERVIEWER", "CANDIDATE", "INTERVIEWER"]);
        expect(segments[0].startMs).toBe(ASKED_OFFSET_MS);
        expect(segments[1].endMs).toBe(ANSWERED_OFFSET_MS);
        expect(segments[1].text).toBe(LONG_ANSWER);
    });
});
