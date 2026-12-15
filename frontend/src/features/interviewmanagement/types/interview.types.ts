export const INTERVIEW_STATUSES = [
    "INVITED",
    "READY",
    "IN_PROGRESS",
    "REPORTING",
    "REPORT_FAILED",
    "PENDING_REVIEW",
    "APPROVED",
    "REJECTED",
    "EXPIRED",
    "CANCELLED",
    "ABANDONED",
    "FAILED",
] as const;

export type InterviewStatus = (typeof INTERVIEW_STATUSES)[number];

export type MailStatus = "PENDING" | "QUEUED" | "FAILED" | "SKIPPED";
export type InvitationStatus = "PENDING" | "ACTIVE" | "USED" | "REVOKED" | "EXPIRED";

export interface Participant {
    key: string;
    userId: number | null;
    participantId: string | null;
}

export interface StatusChange {
    sequenceNumber: number;
    fromStatus: InterviewStatus | null;
    toStatus: InterviewStatus;
    changedAt: string;
    actor: Participant;
    reason: string | null;
}

export interface InterviewSession {
    id: string;
    candidateName?: string | null;
    departmentId: number;
    candidate: Participant;
    owner: Participant;
    position: string | null;
    questionCount: number;
    status: InterviewStatus;
    createdAt: string;
    startedAt: string | null;
    endedAt: string | null;
    history: StatusChange[];
}

export interface InterviewSummary {
    id: string;
    candidateName?: string | null;
    departmentId: number;
    candidate: Participant;
    position: string | null;
    questionCount: number;
    status: InterviewStatus;
    createdAt: string;
    endedAt: string | null;
}

export interface InterviewPage {
    items: InterviewSummary[];
    page: number;
    size: number;
    totalItems: number;
    totalPages: number;
}

export interface Invitation {
    id: string;
    status: InvitationStatus;
    mailStatus: MailStatus;
    mailAttempts: number;
    mailError: string | null;
    expiresAt: string | null;
    createdAt: string;
}

export type AiProviderCode = "GEMINI" | "QWEN" | "ELEVENLABS";
export type KeySource = "SYSTEM" | "OWN";

export interface AiKeyStatus {
    providerCode: AiProviderCode;
    configured: boolean;
    lastFour: string | null;
    baseUrl: string | null;
    voiceId: string | null;
    updatedAt: string | null;
}

export interface AiSettings {
    keySource: KeySource;
    modelId: string | null;
    ownKeys: AiKeyStatus[];
    systemKeys: AiKeyStatus[];
    canManageSystem: boolean;
}

export interface AiModelOption {
    id: string;
    providerCode: AiProviderCode;
    providerName: string;
    code: string;
    name: string;
}

export interface AiKeyInput {
    apiKey: string;
    baseUrl?: string;
    voiceId?: string;
}

export interface GeminiKeyStatus {
    configured: boolean;
    lastFour: string | null;
    updatedAt: string | null;
}

export interface CreateInterviewRequest {
    departmentId: number;
    participantId: string;
    candidateEmail: string;
    candidateName: string;
    position: string;
    questionCount: number;
}

export interface Recipient {
    candidateEmail: string;
    candidateName: string;
}

export interface InvitationSummary {
    interviewId: string;
    status: InterviewStatus;
    expiresAt: string | null;
}

export interface InvitationAccepted {
    interviewId: string;
    status: InterviewStatus;
    accessToken: string;
    readyExpiresAt: string | null;
}

export interface CandidateQuestion {
    number: number;
    text: string;
}

export type RecordingKind = "AUDIO" | "VIDEO";

export type ConsentCode = "VOICE_TRANSCRIPTION" | "RECORD_AUDIO" | "RECORD_VIDEO" | "AGREEMENT";

export interface ConsentItem {
    code: ConsentCode;
    text: string;
}

export interface CandidateConsent {
    items: ConsentItem[];
    given: boolean;
    recordAudio: boolean;
    recordVideo: boolean;
}

export interface Credit {
    enforced: boolean;
    balanceUsd: number;
    grantedUsd: number;
    spentUsd: number;
    recentGrants: { amountUsd: number; note: string | null; grantedBy: number; at: string }[];
    spending: { purpose: string; costUsd: number; calls: number }[];
}

export interface CreditBalance {
    userId: number;
    grantedUsd: number;
    spentUsd: number;
    balanceUsd: number;
}

export interface AnswerMeta {
    cutShort: boolean;
    repeats: number;
}

export interface CandidateInterview {
    interviewId: string;
    status: InterviewStatus;
    position: string | null;
    questionCount: number;
    answeredCount: number;
    currentQuestion: CandidateQuestion | null;
    awaitingQuestion: boolean;
    voiceAvailable: boolean;
    dictationAvailable: boolean;
    endsAt: string | null;
    silencePromptSeconds: number | null;
    answerLimitSeconds: number | null;
    maxQuestionRepeats: number | null;
    consent: CandidateConsent;
}

export interface TranscriptTurn {
    number: number;
    question: string;
    answer: string | null;
    askedAt: string;
    answeredAt: string | null;
    score: number | null;
    feedback: string | null;
    cutShort?: boolean;
    questionRepeats?: number;
}

export type ReportJobStatus = "QUEUED" | "RUNNING" | "DONE" | "FAILED";

export type TranscriptSpeaker = "INTERVIEWER" | "CANDIDATE" | "OTHER";

export interface TranscriptSegment {
    speaker: TranscriptSpeaker;
    startMs: number;
    endMs: number;
    text: string;
}

export interface RubricLevel {
    label: string;
    min: number;
    max: number;
    description: string;
}

export interface RubricCriterion {
    key: string;
    name: string;
    description: string;
    maxScore: number;
    levels: RubricLevel[];
}

export interface RubricSnapshot {
    rubric: string;
    version: number;
    title: string;
    criteria: RubricCriterion[];
}

export interface ReportEvidence {
    quote: string;
    startMs: number | null;
}

export interface CriterionScore {
    key: string;
    score: number;
    levelLabel: string | null;
    rationale: string;
    evidence: ReportEvidence[];
}

export interface AiReport {
    criteria: CriterionScore[];
    summary: string;
    strengths: string[];
    concerns: string[];
    language: string | null;
    notes: string[];
}

export interface EvidenceSelection {
    quote: string;
}

export interface ReportMedia {
    kind: RecordingKind;
    url: string;
    mimeType: string;
    durationMs: number | null;
    sizeBytes: number | null;
    offsetMs: number | null;
}

export interface InterviewReport {
    sessionId: string;
    status: InterviewStatus;
    owner: boolean;
    reportStatus: ReportJobStatus | null;
    lastError: string | null;
    model: string | null;
    generatedAt: string | null;
    version: number | null;
    language: string | null;
    rubric: RubricSnapshot | null;
    ai: AiReport | null;
    review: AiReport | null;
    transcript: TranscriptSegment[] | null;
    media?: ReportMedia[] | null;
    consents?: { code: ConsentCode; text: string; givenAt: string }[] | null;
    recordingDeletedAt?: string | null;
    score100: number | null;
    rank: string | null;
    decidedAt: string | null;
    autoApproved: boolean;
}

export interface DemoMail {
    id: string;
    interviewId: string;
    sentAt: string;
    to: string;
    subject: string;
    candidateName: string;
    link: string;
    expiresAt: string;
}

export type AiUsagePurpose = "QUESTION" | "EVALUATION";

export interface AiUsageCall {
    purpose: AiUsagePurpose;
    providerCode: string;
    modelCode: string;
    inputTokens: number | null;
    outputTokens: number | null;
    costUsd: number | null;
    createdAt: string;
}

export interface AiUsage {
    calls: AiUsageCall[];
    callCount: number;
    inputTokens: number;
    outputTokens: number;
    costUsd: number;
    complete: boolean;
}

export interface InterviewApi {
    getAiSettings(): Promise<AiSettings>;
    getCredit(): Promise<Credit>;
    listCredits(): Promise<CreditBalance[]>;
    grantCredit(userId: number, amountUsd: number, note: string): Promise<Credit>;
    saveAiSettings(keySource: KeySource, modelId: string | null): Promise<AiSettings>;
    listAiModels(): Promise<AiModelOption[]>;
    saveOwnKey(provider: AiProviderCode, input: AiKeyInput): Promise<AiKeyStatus>;
    deleteOwnKey(provider: AiProviderCode): Promise<void>;
    saveSystemKey(provider: AiProviderCode, input: AiKeyInput): Promise<AiKeyStatus>;
    deleteSystemKey(provider: AiProviderCode): Promise<void>;
    getKeyStatus(): Promise<GeminiKeyStatus>;
    saveKey(apiKey: string): Promise<GeminiKeyStatus>;
    deleteKey(): Promise<void>;
    listInterviews(page: number): Promise<InterviewPage>;
    createInterview(request: CreateInterviewRequest): Promise<InterviewSession>;
    getInterview(id: string): Promise<InterviewSession>;
    listInvitations(id: string): Promise<Invitation[]>;
    resendInvitation(id: string, recipient: Recipient): Promise<Invitation>;
    cancelInterview(id: string, reason: string | null): Promise<InterviewSession>;
    getReport(id: string): Promise<InterviewReport>;
    getAiUsage(id: string): Promise<AiUsage>;
    approveReport(id: string): Promise<InterviewReport>;
    rejectReport(id: string, reason: string): Promise<InterviewReport>;
    reopenReport(id: string): Promise<InterviewReport>;
    deleteRecording(id: string): Promise<void>;
    retryReport(id: string): Promise<InterviewSession>;
    previewInvitation(token: string): Promise<InvitationSummary>;
    acceptInvitation(token: string): Promise<InvitationAccepted>;
    candidateView(accessToken: string): Promise<CandidateInterview>;
    candidateQuestion(accessToken: string): Promise<CandidateInterview>;
    candidateAnswer(accessToken: string, answer: string, meta?: AnswerMeta): Promise<CandidateInterview>;
    candidateFinish(accessToken: string): Promise<CandidateInterview>;
    candidateQuestionSpeech(accessToken: string): Promise<Blob>;
    candidateTranscribe(accessToken: string, audio: Blob): Promise<string>;
    candidateConsent(accessToken: string, accepted: ConsentCode[]): Promise<CandidateInterview>;
    candidateMediaStart(accessToken: string, kind: RecordingKind, mimeType: string): Promise<number>;
    candidateMediaChunk(accessToken: string, kind: RecordingKind, sequence: number, data: Blob): Promise<number>;
}
