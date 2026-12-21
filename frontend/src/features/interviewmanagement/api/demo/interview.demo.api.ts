import {
    ANSWER_MAX_LENGTH,
    API_KEY_RULE,
    INTERVIEW_PATHS,
    LIVE_STATUSES,
    RESENDABLE_STATUSES,
} from "../../constants/interview.constants";
import type {
    AiKeyInput,
    AiKeyStatus,
    AiModelOption,
    AiProviderCode,
    AiSettings,
    AiUsage,
    AiUsageCall,
    CandidateInterview,
    CreateInterviewRequest,
    DemoMail,
    InterviewApi,
    InterviewSession,
    InterviewStatus,
    InterviewReport,
    Invitation,
    InvitationAccepted,
    InvitationSummary,
    KeySource,
    Participant,
    Recipient,
    StatusChange,
} from "../../types/interview.types";
import { HTTP, InterviewApiError } from "../interview.errors";
import {
    clearState,
    EMPTY_KEY,
    mutate,
    readState,
    type DemoInterview,
    type DemoInvitation,
    type DemoState,
} from "./demoState";
import { DEMO_MODEL_NAME, buildAiReport, buildRubricSnapshot, buildTranscript, nextQuestionText, rankOf, score100Of } from "./demoScript";
import { canMoveTo } from "./statusRules";

const TEACHER_USER_ID = 7;
const DEMO_DEPARTMENT_ID = 1;
const THINK_MS = 700;
const QUICK_MS = 250;
const DEMO_MODEL = "gemini-3.8-flash";
const DEMO_PROVIDER = "GEMINI";
const DEMO_INPUT_USD_PER_MILLION = 0.3;
const DEMO_OUTPUT_USD_PER_MILLION = 2.5;
const TOKENS_PER_MILLION = 1_000_000;
const DEMO_QUESTION_TOKENS = { input: 700, growth: 160, output: 38 };
const DEMO_LANGUAGE = "en";

function demoCall(purpose: AiUsageCall["purpose"], createdAt: string, inputTokens: number, outputTokens: number): AiUsageCall {
    const costUsd = (inputTokens * DEMO_INPUT_USD_PER_MILLION + outputTokens * DEMO_OUTPUT_USD_PER_MILLION) / TOKENS_PER_MILLION;
    return { purpose, providerCode: DEMO_PROVIDER, modelCode: DEMO_MODEL, inputTokens, outputTokens, costUsd, createdAt };
}
const REPORT_DELAY_MS = 4000;
const INVITATION_VALID_MS = 72 * 3600 * 1000;
const READY_VALID_MS = 48 * 3600 * 1000;
const MAIL_SUBJECT = "You are invited to an online interview";

const MESSAGES = {
    keyRequired: "Save your Gemini API key in your settings before creating an interview",
    keyInvalid: "apiKey must be 20 to 256 letters, digits, dots, dashes or underscores",
    aiUnavailable: "The AI interviewer is not available right now, please try again in a moment",
    voiceUnavailable: "The interviewer's voice is not available in the demo",
    dictationUnavailable: "Dictation is not available in the demo",
    sourceKeyMissing: "There is no key for this model's provider in the chosen source",
    linkInvalid: "This interview link is not valid",
    invitationInvalid: "This invitation link is not valid",
    invitationUsed: "This invitation has already been used",
    invitationWithdrawn: "This invitation was withdrawn",
    invitationExpired: "This invitation has expired",
    noOpenQuestion: "There is no open question to answer",
    notInProgress: "This interview is not in progress",
    notPendingReview: "The report is not waiting for a decision",
    notAutoApproved: "Only a report the system approved on its own can be reopened",
    answerInvalid: "answer is required and must not be longer than 4000 characters",
    notFound: "Interview session was not found",
    duplicate: "This candidate already has an interview that is invited, ready or in progress",
} as const;

const teacher: Participant = { key: `u:${TEACHER_USER_ID}`, userId: TEACHER_USER_ID, participantId: null };

function pause(milliseconds: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function nowIso(): string {
    return new Date().toISOString();
}

function newToken(): string {
    return `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll("-", "");
}

function illegalMove(from: InterviewStatus, to: InterviewStatus): InterviewApiError {
    return new InterviewApiError(HTTP.conflict, `Interview session cannot move from ${from} to ${to}`);
}

function moveTo(interview: DemoInterview, target: InterviewStatus, actor: Participant, reason: string | null): void {
    const session = interview.session;
    if (!canMoveTo(session.status, target)) throw illegalMove(session.status, target);
    const change: StatusChange = {
        sequenceNumber: session.history.length + 1,
        fromStatus: session.status,
        toStatus: target,
        changedAt: nowIso(),
        actor,
        reason,
    };
    session.history.push(change);
    session.status = target;
    if (target === "IN_PROGRESS") session.startedAt = change.changedAt;
    if (!LIVE_STATUSES.includes(target)) {
        interview.accessToken = null;
        interview.readyExpiresAt = null;
    }
    if (["APPROVED", "REJECTED", "EXPIRED", "CANCELLED", "ABANDONED", "FAILED"].includes(target)) {
        session.endedAt = change.changedAt;
    }
}

function candidateActor(interview: DemoInterview): Participant {
    return interview.session.candidate;
}

function systemActor(): Participant {
    return { key: "system", userId: null, participantId: null };
}

function settle(interview: DemoInterview, state: DemoState): void {
    const due = interview.reportReadyAt && new Date(interview.reportReadyAt).getTime() <= Date.now();
    if (interview.session.status !== "REPORTING" || !due) return;
    interview.reportReadyAt = null;
    if (state.aiOutage) {
        interview.reportError = MESSAGES.aiUnavailable;
        moveTo(interview, "REPORT_FAILED", systemActor(), "The report could not be produced");
        return;
    }
    interview.report = { ai: buildAiReport(interview.turns, interview.session.questionCount), generatedAt: nowIso(), decidedAt: null };
    interview.reportError = null;
    moveTo(interview, "PENDING_REVIEW", systemActor(), null);
}

function requirePendingReview(interview: DemoInterview): void {
    if (interview.session.status !== "PENDING_REVIEW") throw new InterviewApiError(HTTP.conflict, MESSAGES.notPendingReview);
}

function reportOf(interview: DemoInterview): InterviewReport {
    const status = interview.session.status;
    const done = interview.report;
    const decided = status === "APPROVED" || status === "REJECTED";
    const score100 = done && status === "APPROVED" ? score100Of(done.ai) : null;
    const origin = interview.session.startedAt ?? interview.session.createdAt;
    return {
        sessionId: interview.session.id,
        status,
        owner: true,
        reportStatus: done ? "DONE" : status === "REPORT_FAILED" ? "FAILED" : status === "REPORTING" ? "RUNNING" : null,
        lastError: interview.reportError,
        model: done ? DEMO_MODEL_NAME : null,
        generatedAt: done?.generatedAt ?? null,
        version: done ? 1 : null,
        language: DEMO_LANGUAGE,
        rubric: done ? buildRubricSnapshot() : null,
        ai: done?.ai ?? null,
        review: null,
        transcript: interview.turns.length > 0 ? buildTranscript(interview.turns, origin) : null,
        score100,
        rank: rankOf(score100),
        decidedAt: decided ? done?.decidedAt ?? null : null,
        autoApproved: false,
    };
}

function find(state: DemoState, id: string): DemoInterview {
    const interview = state.interviews.find((candidate) => candidate.session.id === id);
    if (!interview) throw new InterviewApiError(HTTP.notFound, MESSAGES.notFound);
    settle(interview, state);
    return interview;
}

function findByAccessToken(state: DemoState, accessToken: string): DemoInterview {
    const interview = state.interviews.find((candidate) => candidate.accessToken === accessToken);
    if (!interview) throw new InterviewApiError(HTTP.notFound, MESSAGES.linkInvalid);
    const deadline = interview.readyExpiresAt ? new Date(interview.readyExpiresAt).getTime() : null;
    if (interview.session.status === "READY" && deadline !== null && deadline <= Date.now()) {
        throw new InterviewApiError(HTTP.notFound, MESSAGES.linkInvalid);
    }
    return interview;
}

function findInvitation(state: DemoState, token: string): { interview: DemoInterview; invitation: DemoInvitation } {
    for (const interview of state.interviews) {
        const invitation = interview.invitations.find((candidate) => candidate.token === token);
        if (invitation) return { interview, invitation };
    }
    throw new InterviewApiError(HTTP.notFound, MESSAGES.invitationInvalid);
}

function requireUsable(invitation: DemoInvitation): void {
    if (invitation.status === "USED") throw new InterviewApiError(HTTP.gone, MESSAGES.invitationUsed);
    if (invitation.status === "REVOKED") throw new InterviewApiError(HTTP.gone, MESSAGES.invitationWithdrawn);
    const expired = invitation.expiresAt !== null && new Date(invitation.expiresAt).getTime() <= Date.now();
    if (invitation.status === "EXPIRED" || expired) throw new InterviewApiError(HTTP.gone, MESSAGES.invitationExpired);
}

function issueInvitation(interview: DemoInterview, state: DemoState, recipient: Recipient): DemoInvitation {
    interview.invitations.filter((existing) => existing.status === "ACTIVE").forEach((existing) => {
        existing.status = "REVOKED";
    });
    const created = nowIso();
    const token = newToken();
    const expiresAt = new Date(Date.now() + INVITATION_VALID_MS).toISOString();
    const invitation: DemoInvitation = {
        id: crypto.randomUUID(),
        status: "ACTIVE",
        mailStatus: "QUEUED",
        mailAttempts: 1,
        mailError: null,
        expiresAt,
        createdAt: created,
        token,
    };
    interview.invitations.unshift(invitation);
    const mail: DemoMail = {
        id: crypto.randomUUID(),
        interviewId: interview.session.id,
        sentAt: created,
        to: recipient.candidateEmail,
        subject: MAIL_SUBJECT,
        candidateName: recipient.candidateName,
        link: `${window.location.origin}${INTERVIEW_PATHS.candidateJoin}?token=${token}`,
        expiresAt,
    };
    state.mail.unshift(mail);
    return invitation;
}

function publicInvitation(invitation: DemoInvitation): Invitation {
    return {
        id: invitation.id,
        status: invitation.status,
        mailStatus: invitation.mailStatus,
        mailAttempts: invitation.mailAttempts,
        mailError: invitation.mailError,
        expiresAt: invitation.expiresAt,
        createdAt: invitation.createdAt,
    };
}

const DEMO_CONSENT_ITEMS: CandidateInterview["consent"]["items"] = [
    { code: "RECORD_AUDIO", text: "My voice is recorded during the interview and kept for up to 21 days so the teacher can listen to it again." },
    { code: "RECORD_VIDEO", text: "My camera is recorded during the interview and kept for up to 21 days so the teacher can watch it again." },
];

function candidateView(interview: DemoInterview): CandidateInterview {
    const turns = interview.turns;
    const last = turns[turns.length - 1];
    const current = last && !last.answer ? { number: last.number, text: last.question } : null;
    return {
        interviewId: interview.session.id,
        status: interview.session.status,
        position: interview.session.position,
        questionCount: interview.session.questionCount,
        answeredCount: turns.filter((turn) => turn.answer).length,
        currentQuestion: current,
        awaitingQuestion: interview.session.status === "IN_PROGRESS" && current === null,
        voiceAvailable: false,
        dictationAvailable: false,
        voiceProvider: interview.voiceProvider ?? "GEMINI",
        avatarProvider: interview.avatarProvider ?? "AUDIO_ORB",
        endsAt: null,
        silencePromptSeconds: null,
        answerLimitSeconds: null,
        maxQuestionRepeats: null,
        consent: {
            items: DEMO_CONSENT_ITEMS,
            given: interview.consentGiven === true,
            recordAudio: true,
            recordVideo: true,
        },
    };
}

function askNextQuestion(interview: DemoInterview, state: DemoState): void {
    if (state.aiOutage) throw new InterviewApiError(HTTP.unavailable, MESSAGES.aiUnavailable);
    const number = interview.turns.length + 1;
    const previous = interview.turns[number - 2]?.answer ?? null;
    interview.turns.push({
        number,
        question: nextQuestionText(interview.session.position, number, previous),
        answer: null,
        askedAt: nowIso(),
        answeredAt: null,
        score: null,
        feedback: null,
    });
}

function beginReporting(interview: DemoInterview, actor: Participant, reason: string | null): void {
    moveTo(interview, "REPORTING", actor, reason);
    interview.reportReadyAt = new Date(Date.now() + REPORT_DELAY_MS).toISOString();
}

async function thinkingAi<T>(action: () => T): Promise<T> {
    await pause(THINK_MS);
    return action();
}

const DEMO_PROVIDERS = ["GEMINI", "QWEN", "ELEVENLABS"] as const;
const DEMO_MODELS: AiModelOption[] = [
    { id: "demo-gemini-flash", providerCode: "GEMINI", providerName: "Google Gemini", code: DEMO_MODEL, name: "Gemini 3.8 Flash" },
    { id: "demo-qwen-flash", providerCode: "QWEN", providerName: "Alibaba Qwen", code: "qwen3.8-flash", name: "Qwen 3.8 Flash" },
];
const demoAi = {
    keySource: "SYSTEM" as KeySource,
    modelId: null as string | null,
    own: new Map<AiProviderCode, AiKeyStatus>(),
    system: new Map<AiProviderCode, AiKeyStatus>(),
};

function demoStatuses(keys: Map<AiProviderCode, AiKeyStatus>): AiKeyStatus[] {
    return DEMO_PROVIDERS.map((provider) => keys.get(provider) ?? { providerCode: provider, configured: false, lastFour: null, baseUrl: null, voiceId: null, updatedAt: null });
}

function demoKey(provider: AiProviderCode, input: AiKeyInput): AiKeyStatus {
    const trimmed = input.apiKey.trim();
    const valid = trimmed.length >= API_KEY_RULE.min && trimmed.length <= API_KEY_RULE.max && API_KEY_RULE.pattern.test(trimmed);
    if (!valid) throw new InterviewApiError(HTTP.badRequest, MESSAGES.keyInvalid);
    return { providerCode: provider, configured: true, lastFour: trimmed.slice(-4), baseUrl: input.baseUrl ?? null, voiceId: input.voiceId ?? null, updatedAt: nowIso() };
}

function demoSettings(): AiSettings {
    return {
        keySource: demoAi.keySource,
        modelId: demoAi.modelId,
        ownKeys: demoStatuses(demoAi.own).filter((status) => status.providerCode !== "ELEVENLABS"),
        systemKeys: demoStatuses(demoAi.system),
        canManageSystem: true,
    };
}

export const demoInterviewApi: InterviewApi = {
    async pendingVideo() { throw new Error("Video reconciliation is unavailable in demo mode."); },
    async reconcileVideo() { throw new Error("Video reconciliation is unavailable in demo mode."); },
    async getQuota() { throw new Error("Allowance is unavailable in demo mode."); },
    async getUserQuota() { throw new Error("Quota management is unavailable in demo mode."); },
    async updateUserQuota() { throw new Error("Quota management is unavailable in demo mode."); },
    async grantQuota() { throw new Error("Quota management is unavailable in demo mode."); },
    async getCredit() {
        return { enforced: false, balanceUsd: 0, grantedUsd: 0, spentUsd: 0, recentGrants: [], spending: [] };
    },

    async listCredits() {
        return [];
    },

    async grantCredit() {
        return { enforced: false, balanceUsd: 0, grantedUsd: 0, spentUsd: 0, recentGrants: [], spending: [] };
    },

    async getAiSettings() {
        await pause(QUICK_MS);
        return demoSettings();
    },

    async saveAiSettings(keySource, modelId) {
        await pause(QUICK_MS);
        const model = DEMO_MODELS.find((candidate) => candidate.id === modelId);
        const keys = keySource === "OWN" ? demoAi.own : demoAi.system;
        if (model && !keys.get(model.providerCode)?.configured) throw new InterviewApiError(HTTP.conflict, MESSAGES.sourceKeyMissing);
        demoAi.keySource = keySource;
        demoAi.modelId = model ? model.id : null;
        return demoSettings();
    },

    async listAiModels() {
        await pause(QUICK_MS);
        return DEMO_MODELS;
    },

    async saveOwnKey(provider, input) {
        await pause(QUICK_MS);
        const status = demoKey(provider, input);
        demoAi.own.set(provider, status);
        return status;
    },

    async deleteOwnKey(provider) {
        await pause(QUICK_MS);
        demoAi.own.delete(provider);
    },

    async saveSystemKey(provider, input) {
        await pause(QUICK_MS);
        const status = demoKey(provider, input);
        demoAi.system.set(provider, status);
        return status;
    },

    async deleteSystemKey(provider) {
        await pause(QUICK_MS);
        demoAi.system.delete(provider);
    },

    async getKeyStatus() {
        await pause(QUICK_MS);
        return readState().key;
    },

    async saveKey(apiKey) {
        await pause(QUICK_MS);
        const trimmed = apiKey.trim();
        const valid = trimmed.length >= API_KEY_RULE.min && trimmed.length <= API_KEY_RULE.max
            && API_KEY_RULE.pattern.test(trimmed);
        if (!valid) throw new InterviewApiError(HTTP.badRequest, MESSAGES.keyInvalid);
        return mutate((state) => {
            state.key = { configured: true, lastFour: trimmed.slice(-4), updatedAt: nowIso() };
            return state.key;
        });
    },

    async deleteKey() {
        await pause(QUICK_MS);
        mutate((state) => {
            state.key = EMPTY_KEY;
        });
    },

    async listInterviews() {
        await pause(QUICK_MS);
        return mutate((state) => {
            state.interviews.forEach((interview) => settle(interview, state));
            const items = state.interviews.map((interview) => interview.session)
                .sort((first, second) => second.createdAt.localeCompare(first.createdAt));
            return { items, page: 0, size: items.length, totalItems: items.length, totalPages: 1 };
        });
    },

    async listInterviewRubrics() {
        const rubric = buildRubricSnapshot();
        return [{ id: rubric.rubric, title: rubric.title, criteriaCount: rubric.criteria.length, version: rubric.version, targetLevel: "JUNIOR" }];
    },
    async getInterviewRubric(id) {
        return mutate((state) => {
            const room = find(state, id);
            return room.gradingRubric ?? null;
        });
    },
    async attachInterviewRubric(id, rubricId) {
        return mutate((state) => {
            const room = find(state, id);
            const rubric = buildRubricSnapshot();
            const editable = ["INVITED", "READY"].includes(room.session.status) || (room.session.status === "REPORT_FAILED" && !room.gradingRubric);
            if (rubricId !== rubric.rubric || !editable) throw new InterviewApiError(HTTP.conflict, "This rubric cannot be attached now.");
            room.gradingRubric = { rubricId, title: rubric.title, version: rubric.version, criteria: rubric.criteria, attachedAt: nowIso() };
            return room.gradingRubric;
        });
    },
    async createInterview(request: CreateInterviewRequest) {
        await pause(THINK_MS / 2);
        return mutate((state) => {
            if (!state.key.configured) throw new InterviewApiError(HTTP.conflict, MESSAGES.keyRequired);
            const duplicate = state.interviews.some((interview) =>
                interview.candidateEmail.toLowerCase() === request.candidateEmail.toLowerCase()
                && LIVE_STATUSES.includes(interview.session.status));
            if (duplicate) throw new InterviewApiError(HTTP.conflict, MESSAGES.duplicate);
            const created = nowIso();
            const session: InterviewSession = {
                id: crypto.randomUUID(),
                candidateName: request.candidateName,
                departmentId: DEMO_DEPARTMENT_ID,
                candidate: { key: `g:${request.participantId}`, userId: null, participantId: request.participantId },
                owner: teacher,
                position: request.position.trim() || null,
                questionCount: request.questionCount,
                status: "INVITED",
                createdAt: created,
                startedAt: null,
                endedAt: null,
                history: [{ sequenceNumber: 1, fromStatus: null, toStatus: "INVITED", changedAt: created, actor: teacher, reason: null }],
            };
            const interview: DemoInterview = {
                session,
                voiceProvider: request.voiceProvider ?? "GEMINI",
                avatarProvider: request.avatarProvider ?? "AUDIO_ORB",
                candidateEmail: request.candidateEmail,
                candidateName: request.candidateName,
                invitations: [],
                accessToken: null,
                readyExpiresAt: null,
                turns: [],
                report: null,
                reportReadyAt: null,
                reportError: null,
            };
            issueInvitation(interview, state, request);
            if (request.rubricId) {
                const rubric = buildRubricSnapshot();
                if (request.rubricId !== rubric.rubric) throw new InterviewApiError(HTTP.conflict, "Choose an active interview rubric.");
                interview.gradingRubric = { rubricId: rubric.rubric, title: rubric.title, version: rubric.version, criteria: rubric.criteria, attachedAt: created };
            }
            state.interviews.unshift(interview);
            return session;
        });
    },

    async getInterview(id) {
        await pause(QUICK_MS / 2);
        return mutate((state) => find(state, id).session);
    },

    async listInvitations(id) {
        await pause(QUICK_MS / 2);
        return mutate((state) => find(state, id).invitations.map(publicInvitation));
    },

    async resendInvitation(id, recipient) {
        await pause(QUICK_MS);
        return mutate((state) => {
            const interview = find(state, id);
            if (!RESENDABLE_STATUSES.includes(interview.session.status)) {
                throw new InterviewApiError(HTTP.conflict, `Interview session ${id} is ${interview.session.status}; invitations can be sent only while it is INVITED, READY or IN_PROGRESS`);
            }
            interview.candidateEmail = recipient.candidateEmail;
            interview.candidateName = recipient.candidateName;
            return publicInvitation(issueInvitation(interview, state, recipient));
        });
    },

    async cancelInterview(id, reason) {
        await pause(QUICK_MS);
        return mutate((state) => {
            const interview = find(state, id);
            moveTo(interview, "CANCELLED", teacher, reason);
            interview.invitations.filter((invitation) => invitation.status === "ACTIVE")
                .forEach((invitation) => { invitation.status = "REVOKED"; });
            return interview.session;
        });
    },

    async getReport(id) {
        await pause(QUICK_MS / 2);
        return mutate((state) => reportOf(find(state, id)));
    },

    async getAiUsage(id) {
        await pause(QUICK_MS / 2);
        return mutate((state): AiUsage => {
            const interview = find(state, id);
            const calls: AiUsageCall[] = interview.turns.map((turn) => demoCall("QUESTION", turn.askedAt, DEMO_QUESTION_TOKENS.input + turn.number * DEMO_QUESTION_TOKENS.growth, DEMO_QUESTION_TOKENS.output));
            return {
                calls,
                callCount: calls.length,
                inputTokens: calls.reduce((sum, call) => sum + (call.inputTokens ?? 0), 0),
                outputTokens: calls.reduce((sum, call) => sum + (call.outputTokens ?? 0), 0),
                costUsd: calls.reduce((sum, call) => sum + (call.costUsd ?? 0), 0),
                complete: true,
            };
        });
    },

    async approveReport(id) {
        await pause(QUICK_MS);
        return mutate((state) => {
            const interview = find(state, id);
            requirePendingReview(interview);
            moveTo(interview, "APPROVED", teacher, null);
            if (interview.report) interview.report.decidedAt = nowIso();
            return reportOf(interview);
        });
    },

    async rejectReport(id, reason) {
        await pause(QUICK_MS);
        return mutate((state) => {
            const interview = find(state, id);
            requirePendingReview(interview);
            moveTo(interview, "REJECTED", teacher, reason);
            if (interview.report) interview.report.decidedAt = nowIso();
            return reportOf(interview);
        });
    },

    async deleteRecording() {
        return undefined;
    },

    async reopenReport() {
        throw new InterviewApiError(HTTP.conflict, MESSAGES.notAutoApproved);
    },

    async retryReport(id) {
        await pause(QUICK_MS);
        return mutate((state) => {
            const interview = find(state, id);
            moveTo(interview, "REPORTING", teacher, "A reviewer asked for the report again");
            interview.reportReadyAt = new Date(Date.now() + REPORT_DELAY_MS).toISOString();
            interview.reportError = null;
            return interview.session;
        });
    },

    async previewInvitation(token): Promise<InvitationSummary> {
        await pause(QUICK_MS);
        const state = readState();
        const { interview, invitation } = findInvitation(state, token);
        requireUsable(invitation);
        return { interviewId: interview.session.id, status: interview.session.status, expiresAt: invitation.expiresAt };
    },

    async acceptInvitation(token): Promise<InvitationAccepted> {
        await pause(QUICK_MS);
        return mutate((state) => {
            const { interview, invitation } = findInvitation(state, token);
            requireUsable(invitation);
            if (interview.session.status === "INVITED") {
                moveTo(interview, "READY", candidateActor(interview), "The candidate accepted the invitation");
            }
            invitation.status = "USED";
            interview.accessToken = newToken();
            if (interview.session.status === "READY") {
                interview.readyExpiresAt = new Date(Date.now() + READY_VALID_MS).toISOString();
            }
            return {
                interviewId: interview.session.id,
                status: interview.session.status,
                accessToken: interview.accessToken,
                readyExpiresAt: interview.readyExpiresAt,
            };
        });
    },

    async candidateView(accessToken) {
        await pause(QUICK_MS / 2);
        return candidateView(findByAccessToken(readState(), accessToken));
    },

    async candidateQuestion(accessToken) {
        return thinkingAi(() => mutate((state) => {
            const interview = findByAccessToken(state, accessToken);
            const status = interview.session.status;
            if (status !== "READY" && status !== "IN_PROGRESS") throw new InterviewApiError(HTTP.conflict, MESSAGES.notInProgress);
            const last = interview.turns[interview.turns.length - 1];
            const hasOpenQuestion = last !== undefined && !last.answer;
            if (!hasOpenQuestion && interview.turns.length < interview.session.questionCount) {
                askNextQuestion(interview, state);
            }
            if (status === "READY") moveTo(interview, "IN_PROGRESS", candidateActor(interview), null);
            return candidateView(interview);
        }));
    },

    async candidateTranscribe() {
        throw new InterviewApiError(HTTP.unavailable, MESSAGES.dictationUnavailable);
    },

    async candidateConsent(accessToken) {
        return mutate((state) => {
            const interview = findByAccessToken(state, accessToken);
            interview.consentGiven = true;
            return candidateView(interview);
        });
    },

    async candidateMediaStart() {
        return 0;
    },

    async candidateMediaChunk(_accessToken, _kind, sequence) {
        return sequence + 1;
    },

    async candidateQuestionSpeech() {
        throw new InterviewApiError(HTTP.unavailable, MESSAGES.voiceUnavailable);
    },

    async candidateAnswer(accessToken, answer) {
        const text = answer.trim();
        if (!text || text.length > ANSWER_MAX_LENGTH) throw new InterviewApiError(HTTP.badRequest, MESSAGES.answerInvalid);
        await pause(THINK_MS);
        const finished = mutate((state): CandidateInterview | null => {
            const interview = findByAccessToken(state, accessToken);
            if (interview.session.status !== "IN_PROGRESS") throw new InterviewApiError(HTTP.conflict, MESSAGES.notInProgress);
            const last = interview.turns[interview.turns.length - 1];
            if (!last || last.answer) throw new InterviewApiError(HTTP.conflict, MESSAGES.noOpenQuestion);
            last.answer = text;
            last.answeredAt = nowIso();
            if (interview.turns.length < interview.session.questionCount) return null;
            beginReporting(interview, candidateActor(interview), null);
            return candidateView(interview);
        });
        if (finished) return finished;
        return mutate((state) => {
            const interview = findByAccessToken(state, accessToken);
            askNextQuestion(interview, state);
            return candidateView(interview);
        });
    },

    async candidateFinish(accessToken) {
        await pause(QUICK_MS);
        return mutate((state) => {
            const interview = findByAccessToken(state, accessToken);
            if (interview.session.status !== "IN_PROGRESS") throw new InterviewApiError(HTTP.conflict, MESSAGES.notInProgress);
            const answered = interview.turns.filter((turn) => turn.answer).length;
            const before = candidateView(interview);
            if (answered === 0) {
                moveTo(interview, "ABANDONED", candidateActor(interview), "The candidate left before answering any question");
            } else {
                beginReporting(interview, candidateActor(interview), null);
            }
            return { ...before, status: interview.session.status, currentQuestion: null, awaitingQuestion: false };
        });
    },
};

export const demoControls = {
    getMailbox(): DemoMail[] {
        return readState().mail;
    },
    isAiOutage(): boolean {
        return readState().aiOutage;
    },
    setAiOutage(enabled: boolean): void {
        mutate((state) => {
            state.aiOutage = enabled;
        });
    },
    reset(): void {
        clearState();
    },
};
