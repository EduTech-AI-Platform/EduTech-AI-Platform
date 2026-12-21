import type { CompetenceEvidence, InterviewTargetLevel } from "../../testmanagement/utils/interview_target_levels";
export const INTERVIEW_STATUSES = [
    "INVITED",
    "READY",
    "IN_PROGRESS",
    "REPORTING",
    "REPORT_FAILED",
    "PRACTICE_COMPLETED",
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

export type InterviewMode = "ASSESSMENT" | "COACHING";

export type InterviewPurpose = "COURSE_AUDIT" | "TECHNICAL_INTERVIEW" | "MOCK_INTERVIEW";

export interface InterviewSession {
    purpose?: InterviewPurpose;
    enterprise?: boolean;
    targetLevel?: InterviewTargetLevel | null;
    interviewMode?: InterviewMode;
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

export interface InterviewRubricOption {
    id: string;
    title: string;
    criteriaCount: number;
    targetLevel?: InterviewTargetLevel | null;
    version?: number;
    departmentId?: number;
}
export interface AttachedInterviewRubric { rubricId: string; version: number; title: string; attachedAt: string; criteria: RubricCriterion[] }

export interface CreateInterviewRequest {
    enterprise?: boolean;
    policyVersionId?: string;
    expectedPolicyVersion?: number;
    pressureProfileId?: string;
    interviewMode?: InterviewMode;
    departmentId: number;
    participantId: string;
    rubricId?: string;
    expectedRubricVersion?: number;
    targetLevel?: InterviewTargetLevel;
    voiceProvider?: VoiceProvider;
    avatarProvider?: AvatarProvider;
    candidateEmail: string;
    candidateName: string;
    position: string;
    questionCount: number;
    durationMinutes?: number;
}

export interface Recipient {
    candidateEmail: string;
    candidateName: string;
}

export interface InvitationSummary {
    title?: string;
    candidateName?: string | null;
    durationMinutes?: number | null;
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
    liveWav?: string;
    askedAt?: string;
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

export type VoiceProvider = "GEMINI" | "ELEVENLABS";
export type AvatarProvider = "TALKING_HEAD" | "SIMLI" | "AUDIO_ORB";

export interface InterviewQuota {
    dailyInterviews: number;
    maxMinutes: number;
    maxConcurrent: number;
    usedToday: number;
    additionalInterviews: number;
    remainingToday: number;
}

export interface PendingVideoReconciliation {
    lease_id: string;
    session_id: string;
    owner_key: string;
    issued_at: string;
    ends_at: string;
}

export interface QuotaConfig {
    dailyInterviews: number;
    maxMinutes: number;
    maxConcurrent: number;
}

export interface Credit {
    enforced: boolean;
    balanceUsd: number;
    reservedUsd?: number;
    availableUsd?: number;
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

export interface Dictation {
    text: string;
    repeatRequested: boolean;
}

export interface AnswerMeta {
    cutShort: boolean;
    repeats: number;
}

export interface CandidateInterview {
    replay?: { expiresAt: string; media: ReportMedia[]; download?: boolean } | null;
    title?: string;
    candidateName?: string | null;
    durationMinutes?: number | null;
    voiceProvider?: VoiceProvider;
    avatarProvider?: AvatarProvider;
    interviewId: string;
    status: InterviewStatus;
    position: string | null;
    questionCount: number;
    answeredCount: number;
    currentQuestion: CandidateQuestion | null;
    awaitingQuestion: boolean;
    voiceAvailable: boolean;
    dictationAvailable: boolean;
    liveTranscription?: boolean;
    language?: string;
    coaching?: boolean;
    answersAtLimit?: number | null;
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
    targetLevel?: InterviewTargetLevel | null;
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

export interface CriterionScore extends CompetenceEvidence {
    key: string;
    score: number | null;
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
    pendingVideo(): Promise<PendingVideoReconciliation[]>;
    reconcileVideo(leaseId: string, seconds: number, note: string): Promise<void>;
    getQuota(): Promise<InterviewQuota>;
    getUserQuota(userId: number): Promise<InterviewQuota>;
    updateUserQuota(userId: number, config: QuotaConfig): Promise<InterviewQuota>;
    grantQuota(userId: number, additionalInterviews: number, note: string): Promise<InterviewQuota>;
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
    listInterviewRubrics(): Promise<InterviewRubricOption[]>;
    getInterviewRubric(id: string): Promise<AttachedInterviewRubric | null>;
    attachInterviewRubric(id: string, rubricId: string): Promise<AttachedInterviewRubric>;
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
    candidateAvailability?(accessToken: string): Promise<{ ready: boolean; remainingSeconds: number | null; operation: string | null }>;
    candidateView(accessToken: string): Promise<CandidateInterview>;
    candidateQuestion(accessToken: string): Promise<CandidateInterview>;
    candidateAnswer(accessToken: string, answer: string, meta?: AnswerMeta): Promise<CandidateInterview>;
    candidateFinish(accessToken: string): Promise<CandidateInterview>;
    candidateSpeechStream?(accessToken: string): Promise<Response>;
    candidateQuestionSpeech(accessToken: string): Promise<Blob>;
    startLive?(accessToken: string): Promise<{ name: string; receipt: string }>;
    candidatePlayed?(token: string, number: number): Promise<{ endsAt: string | null }>;
    liveFrame?(accessToken: string, receipt: string, sequence: number, data: string, end: boolean): Promise<Dictation>;
    completeLive?(accessToken: string, receipt: string, seconds: number, text: string): Promise<Dictation>;
    candidateTranscribe(accessToken: string, audio: Blob): Promise<Dictation>;
    candidateConsent(accessToken: string, accepted: ConsentCode[]): Promise<CandidateInterview>;
    candidateMediaStart(accessToken: string, kind: RecordingKind, mimeType: string, recorderId?: string): Promise<number>;
    candidateMediaChunk(accessToken: string, kind: RecordingKind, sequence: number, data: Blob, recorderId?: string): Promise<number>;
}
