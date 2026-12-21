import { DEMO_STATE_STORAGE_KEY } from "../../constants/interview.constants";
import type {
    AttachedInterviewRubric,
    AvatarProvider,
    VoiceProvider,
    DemoMail,
    GeminiKeyStatus,
    Invitation,
    AiReport,
    InterviewSession,
    TranscriptTurn,
} from "../../types/interview.types";

export interface DemoInvitation extends Invitation {
    token: string;
}

export interface DemoReport {
    ai: AiReport;
    generatedAt: string;
    decidedAt: string | null;
}

export interface DemoInterview {
    voiceProvider?: VoiceProvider;
    avatarProvider?: AvatarProvider;
    session: InterviewSession;
    candidateEmail: string;
    candidateName: string;
    invitations: DemoInvitation[];
    accessToken: string | null;
    readyExpiresAt: string | null;
    turns: TranscriptTurn[];
    report: DemoReport | null;
    reportReadyAt: string | null;
    reportError: string | null;
    consentGiven?: boolean;
    gradingRubric?: AttachedInterviewRubric;
}

export interface DemoState {
    key: GeminiKeyStatus;
    interviews: DemoInterview[];
    mail: DemoMail[];
    aiOutage: boolean;
}

export const EMPTY_KEY: GeminiKeyStatus = { configured: false, lastFour: null, updatedAt: null };

export function emptyState(): DemoState {
    return { key: EMPTY_KEY, interviews: [], mail: [], aiOutage: false };
}

export function readState(): DemoState {
    const stored = localStorage.getItem(DEMO_STATE_STORAGE_KEY);
    if (!stored) return emptyState();
    try {
        return { ...emptyState(), ...(JSON.parse(stored) as Partial<DemoState>) };
    } catch {
        return emptyState();
    }
}

export function writeState(state: DemoState): void {
    localStorage.setItem(DEMO_STATE_STORAGE_KEY, JSON.stringify(state));
}

export function mutate<T>(change: (state: DemoState) => T): T {
    const state = readState();
    const result = change(state);
    writeState(state);
    return result;
}

export function clearState(): void {
    localStorage.removeItem(DEMO_STATE_STORAGE_KEY);
}
