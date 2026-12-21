import type { AiReport, CriterionScore, RubricSnapshot, TranscriptSegment, TranscriptTurn } from "../../types/interview.types";
import { DEMO_CRITERIA, DEMO_SCALE, type DemoCriterion } from "./demoRubric";

const GENERIC_ROLE = "this role";
const QUOTE_WORDS = 6;
const MIN_QUOTE_LENGTH = 12;
const MAX_QUOTE_LENGTH = 600;
const PERCENT = 100;
const SENTENCE_END = /(?<=[.!?])\s+/;
const WORDS_FOR_THIN_ANSWER = 20;
const WORDS_FOR_SOLID_ANSWER = 35;
const WORDS_FOR_RICH_ANSWER = 50;
const STRONG_SCORE = 4;
const RANK_A_SCORE = 85;
const RANK_B_SCORE = 70;
const RANK_C_SCORE = 50;
const RUBRIC_TITLE = "Written interview, general";
const DEMO_RUBRIC_ID = "5f1d3c7a-8a2e-4b6f-9d14-2c7e0a6b9f31";
const DEMO_LANGUAGE = "en";
export const DEMO_MODEL_NAME = "gemini (simulated for the demo)";

const QUESTION_BANK: readonly string[] = [
    "Tell me about a piece of work you are proud of as {role}. What exactly was your part in it?",
    "How do you approach a problem you have never seen before?",
    "Describe a technical trade-off you made recently and why you chose that side.",
    "How do you make sure your work is correct before you hand it over?",
    "Tell me about a disagreement with a teammate. How did it end?",
    "What would you want to learn in your first two weeks as {role}?",
    "What is a mistake you made, and what did you change afterwards?",
    "How do you keep your skills current while working on deadlines?",
    "Walk me through how you would design a small but real feature in your field.",
    "Where would you like to be in two years, and how does {role} help you get there?",
];

function wordsOf(text: string): string[] {
    return text.trim().split(/\s+/).filter(Boolean);
}

export function roleLabel(position: string | null): string {
    return position ? `a ${position}` : GENERIC_ROLE;
}

export function nextQuestionText(position: string | null, number: number, previousAnswer: string | null): string {
    const base = QUESTION_BANK[(number - 1) % QUESTION_BANK.length].replaceAll("{role}", roleLabel(position));
    if (!previousAnswer) return base;
    const quoted = wordsOf(previousAnswer).slice(0, QUOTE_WORDS).join(" ");
    return `Thanks. You said "${quoted}...". Let us move on. ${base}`;
}

function firstQuotableSentence(answer: string): string | null {
    const normalised = answer.replace(/\s+/g, " ").trim();
    const sentence = normalised.split(SENTENCE_END).find((candidate) => candidate.length >= MIN_QUOTE_LENGTH);
    const quote = sentence ?? (normalised.length >= MIN_QUOTE_LENGTH ? normalised : null);
    return quote === null ? null : quote.slice(0, MAX_QUOTE_LENGTH);
}

function scoreForAnswer(answer: string): number {
    const wordCount = wordsOf(answer).length;
    if (wordCount < WORDS_FOR_THIN_ANSWER) return 2;
    if (wordCount < WORDS_FOR_SOLID_ANSWER) return 3;
    if (wordCount < WORDS_FOR_RICH_ANSWER) return 4;
    return DEMO_SCALE.max;
}

function levelFor(criterion: DemoCriterion, score: number) {
    return [...criterion.levels].reverse().find((candidate) => candidate.score <= score) ?? criterion.levels[0];
}

function offsetOf(origin: string, moment: string): number {
    return Math.max(0, new Date(moment).getTime() - new Date(origin).getTime());
}

export function buildTranscript(turns: TranscriptTurn[], origin: string): TranscriptSegment[] {
    return turns.flatMap((turn): TranscriptSegment[] => {
        const asked = offsetOf(origin, turn.askedAt);
        const question: TranscriptSegment = { speaker: "INTERVIEWER", startMs: asked, endMs: asked, text: turn.question };
        if (!turn.answer || !turn.answeredAt) return [question];
        return [question, { speaker: "CANDIDATE", startMs: asked, endMs: Math.max(asked, offsetOf(origin, turn.answeredAt)), text: turn.answer }];
    });
}

export function buildRubricSnapshot(): RubricSnapshot {
    return {
        rubric: DEMO_RUBRIC_ID,
        version: 1,
        title: RUBRIC_TITLE,
        criteria: DEMO_CRITERIA.map((criterion) => ({
            key: criterion.code,
            targetLevel: "JUNIOR" as const,
            name: criterion.name,
            description: "",
            maxScore: DEMO_SCALE.max,
            levels: criterion.levels.map((level) => ({ label: `Level ${level.score}`, min: level.score, max: level.score, description: level.descriptor })),
        })),
    };
}

function scoreCriterion(criterion: DemoCriterion, position: number, answered: TranscriptTurn[]): CriterionScore | null {
    const turn = answered.length ? answered[position % answered.length] : null;
    const quote = turn?.answer ? firstQuotableSentence(turn.answer) : null;
    if (!turn || !turn.answer || quote === null) return null;
    const score = scoreForAnswer(turn.answer);
    const level = levelFor(criterion, score);
    return { key: criterion.code, score, levelLabel: `Level ${level.score}`, rationale: level.descriptor, evidence: [{ quote, startMs: null }] };
}

export function score100Of(report: AiReport): number | null {
    if (report.criteria.length === 0) return null;
    let earned = 0;
    for (const criterion of report.criteria) {
        if (criterion.score === null) return null;
        earned += criterion.score;
    }
    return Math.round((earned * PERCENT) / (report.criteria.length * DEMO_SCALE.max));
}

export function rankOf(score100: number | null): string | null {
    if (score100 === null) return null;
    if (score100 >= RANK_A_SCORE) return "A";
    if (score100 >= RANK_B_SCORE) return "B";
    if (score100 >= RANK_C_SCORE) return "C";
    return "D";
}

export function buildAiReport(turns: TranscriptTurn[], questionCount: number): AiReport {
    const answered = turns.filter((turn) => turn.answer);
    const criteria = DEMO_CRITERIA
        .map((criterion, position) => scoreCriterion(criterion, position, answered))
        .filter((score): score is CriterionScore => score !== null);
    const nameOf = (key: string) => (DEMO_CRITERIA.find((criterion) => criterion.code === key)?.name ?? key).toLowerCase();
    const strong = criteria.filter((criterion) => criterion.score !== null && criterion.score >= STRONG_SCORE);
    const weak = criteria.filter((criterion) => criterion.score !== null && criterion.score < STRONG_SCORE);
    const unscored = DEMO_CRITERIA.filter((criterion) => !criteria.some((score) => score.key === criterion.code));
    return {
        criteria,
        summary: `The candidate answered ${answered.length} of ${questionCount} questions.`,
        strengths: strong.map((criterion) => `Strong on ${nameOf(criterion.key)}`),
        concerns: [
            ...weak.map((criterion) => `Show more depth on ${nameOf(criterion.key)}`),
            ...unscored.map((criterion) => `Not enough evidence yet for ${criterion.name.toLowerCase()}`),
        ],
        language: DEMO_LANGUAGE,
        notes: [],
    };
}
