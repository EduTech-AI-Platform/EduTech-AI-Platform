import type {
    InterviewSession,
    InterviewStatus,
    Participant,
    StatusChange,
    TranscriptTurn,
} from "../../types/interview.types";
import { buildAiReport, buildRubricSnapshot } from "./demoScript";
import { writeState, type DemoInterview, type DemoState } from "./demoState";

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const TEACHER: Participant = { key: "u:7", userId: 7, participantId: null };
const SYSTEM: Participant = { key: "system", userId: null, participantId: null };
const SAMPLE_KEY_LAST_FOUR = "n3Qz";

interface SampleTurn {
    question: string;
    answer: string | null;
}

interface SampleSpec {
    name: string;
    email: string;
    position: string;
    createdAgoMs: number;
    status: InterviewStatus;
    turns: SampleTurn[];
    questionCount: number;
    reviewComment: string | null;
}

const BACKEND_TURNS: SampleTurn[] = [
    {
        question: "Tell me about a piece of work you are proud of as a Backend developer. What exactly was your part in it?",
        answer: "I rebuilt the order export of our shop service. It timed out on big merchants, so I moved it to a background job with a progress table and paged queries. The export for 200k orders went from a timeout to about 40 seconds.",
    },
    {
        question: "How do you make sure a database change is safe to release?",
        answer: "I write a migration that can run twice, test it on a copy of production data, and release the code that works with both schemas first. Then I run the destructive step in a later release.",
    },
    {
        question: "Describe a bug that only happened in production. How did you find it?",
        answer: "A counter went wrong under load. I added logging with request ids, saw two threads updating the same row, and fixed it with an optimistic lock.",
    },
    {
        question: "How would you design rate limiting for a public API?",
        answer: "A token bucket per API key in Redis, with a small burst size. Return 429 with Retry-After.",
    },
    {
        question: "Where do you want to be in two years, and how does this role help you get there?",
        answer: "I want to lead a small team on a data heavy product. This role gives me ownership of a service end to end, which is the best practice for that.",
    },
];

const ANALYST_TURNS: SampleTurn[] = [
    {
        question: "How do you check that a dataset can be trusted before you analyse it?",
        answer: "I profile every column for nulls and odd ranges, compare row counts with the source system, and ask the owner about anything surprising before I build on it.",
    },
    {
        question: "Explain a technical trade-off you made recently and why you chose that side.",
        answer: "I used a sample of 10 percent for a weekly report because the full run took hours. I documented the error margin in the report footer.",
    },
    {
        question: "How do you explain a surprising result to someone who is not technical?",
        answer: "I start with the decision they need to make, show one chart, and say what I am sure about and what I am not.",
    },
];

const SAMPLES: SampleSpec[] = [
    {
        name: "Minh Anh Nguyen",
        email: "minhanh.nguyen@mail.example",
        position: "Backend developer",
        createdAgoMs: 2 * DAY_MS + 3 * HOUR_MS,
        status: "PENDING_REVIEW",
        questionCount: 5,
        turns: BACKEND_TURNS,
        reviewComment: null,
    },
    {
        name: "Hoang Gia Tran",
        email: "hoanggia.tran@mail.example",
        position: "Data analyst",
        createdAgoMs: 5 * DAY_MS,
        status: "APPROVED",
        questionCount: 3,
        turns: ANALYST_TURNS,
        reviewComment: "Good fit for the reporting team. Schedule a call with the team lead.",
    },
    {
        name: "Linh Thuy Pham",
        email: "linh.pham@mail.example",
        position: "Frontend developer",
        createdAgoMs: 40 * MINUTE_MS,
        status: "INVITED",
        questionCount: 5,
        turns: [],
        reviewComment: null,
    },
];

function change(sequence: number, from: InterviewStatus | null, to: InterviewStatus, at: number, actor: Participant, reason: string | null): StatusChange {
    return { sequenceNumber: sequence, fromStatus: from, toStatus: to, changedAt: new Date(at).toISOString(), actor, reason };
}

function historyFor(spec: SampleSpec, candidate: Participant, createdAt: number): StatusChange[] {
    const history: StatusChange[] = [change(1, null, "INVITED", createdAt, TEACHER, null)];
    if (spec.status === "INVITED") return history;
    const step = 20 * MINUTE_MS;
    history.push(change(2, "INVITED", "READY", createdAt + step, candidate, "The candidate accepted the invitation"));
    history.push(change(3, "READY", "IN_PROGRESS", createdAt + 2 * step, candidate, null));
    history.push(change(4, "IN_PROGRESS", "REPORTING", createdAt + 5 * step, candidate, null));
    history.push(change(5, "REPORTING", "PENDING_REVIEW", createdAt + 5 * step + MINUTE_MS, SYSTEM, null));
    if (spec.status === "APPROVED") {
        history.push(change(6, "PENDING_REVIEW", "APPROVED", createdAt + DAY_MS, TEACHER, spec.reviewComment));
    }
    return history;
}

function interviewFrom(spec: SampleSpec, index: number): DemoInterview {
    const createdAt = Date.now() - spec.createdAgoMs;
    const participantId = crypto.randomUUID();
    const candidate: Participant = { key: `g:${participantId}`, userId: null, participantId };
    const history = historyFor(spec, candidate, createdAt);
    const finished = history[history.length - 1];
    const session: InterviewSession = {
        id: crypto.randomUUID(),
        candidateName: spec.name,
        departmentId: 1,
        candidate,
        owner: TEACHER,
        position: spec.position,
        questionCount: spec.questionCount,
        status: spec.status,
        createdAt: new Date(createdAt).toISOString(),
        startedAt: history.length > 2 ? history[2].changedAt : null,
        endedAt: spec.status === "APPROVED" ? finished.changedAt : null,
        history,
    };
    const turns: TranscriptTurn[] = spec.turns.map((turn, position) => ({
        number: position + 1,
        question: turn.question,
        answer: turn.answer,
        askedAt: new Date(createdAt + (2 + position) * 5 * MINUTE_MS).toISOString(),
        answeredAt: turn.answer ? new Date(createdAt + (2 + position) * 5 * MINUTE_MS + 3 * MINUTE_MS).toISOString() : null,
        score: null,
        feedback: null,
    }));
    const invitationStatus = spec.status === "INVITED" ? "ACTIVE" : "USED";
    const rubric = buildRubricSnapshot();
    return {
        session,
        gradingRubric: { rubricId: rubric.rubric, title: rubric.title, version: rubric.version, criteria: rubric.criteria, attachedAt: session.createdAt },
        candidateEmail: spec.email,
        candidateName: spec.name,
        invitations: [{
            id: crypto.randomUUID(),
            status: invitationStatus,
            mailStatus: "QUEUED",
            mailAttempts: 1,
            mailError: null,
            expiresAt: new Date(createdAt + 3 * DAY_MS).toISOString(),
            createdAt: session.createdAt,
            token: `sample-${index}-${participantId}`,
        }],
        accessToken: null,
        readyExpiresAt: null,
        turns,
        report: spec.turns.length > 0
            ? { ai: buildAiReport(turns, spec.questionCount), generatedAt: history[4]?.changedAt ?? session.createdAt, decidedAt: null }
            : null,
        reportReadyAt: null,
        reportError: null,
    };
}

export function loadSampleData(): void {
    const state: DemoState = {
        key: { configured: true, lastFour: SAMPLE_KEY_LAST_FOUR, updatedAt: new Date(Date.now() - 6 * DAY_MS).toISOString() },
        interviews: SAMPLES.map(interviewFrom),
        mail: [],
        aiOutage: false,
    };
    const waiting = state.interviews[2];
    state.mail = [{
        id: crypto.randomUUID(),
        interviewId: waiting.session.id,
        sentAt: waiting.session.createdAt,
        to: waiting.candidateEmail,
        subject: "You are invited to an online interview",
        candidateName: waiting.candidateName,
        link: `${window.location.origin}/interview/join?token=${waiting.invitations[0].token}`,
        expiresAt: waiting.invitations[0].expiresAt ?? waiting.session.createdAt,
    }];
    writeState(state);
}
