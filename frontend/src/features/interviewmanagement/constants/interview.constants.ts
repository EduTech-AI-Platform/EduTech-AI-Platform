import type { InterviewStatus } from "../types/interview.types";

export type StatusTone = "neutral" | "info" | "progress" | "warning" | "success" | "danger";

export interface StatusPresentation {
    label: string;
    tone: StatusTone;
    meaning: string;
}

export const STATUS_PRESENTATION: Record<InterviewStatus, StatusPresentation> = {
    INVITED: { label: "Invited", tone: "info", meaning: "The invitation was mailed. Waiting for the candidate to accept." },
    READY: { label: "Ready", tone: "info", meaning: "Accepted. The candidate can start whenever they are ready." },
    IN_PROGRESS: { label: "In progress", tone: "progress", meaning: "The AI is interviewing the candidate right now." },
    REPORTING: { label: "Writing report", tone: "progress", meaning: "The interview is over. The AI is writing a draft report." },
    PRACTICE_COMPLETED: { label: "Practice completed", tone: "success", meaning: "The coaching session ended without a formal score." },
    REPORT_FAILED: { label: "Report failed", tone: "danger", meaning: "The AI could not write the report. A teacher can retry." },
    PENDING_REVIEW: { label: "Needs review", tone: "warning", meaning: "The draft report is ready. A teacher decides." },
    APPROVED: { label: "Approved", tone: "success", meaning: "A teacher approved the candidate." },
    REJECTED: { label: "Rejected", tone: "neutral", meaning: "A teacher rejected the candidate." },
    EXPIRED: { label: "Expired", tone: "neutral", meaning: "The candidate did not accept or start in time." },
    CANCELLED: { label: "Cancelled", tone: "neutral", meaning: "A teacher cancelled the interview." },
    ABANDONED: { label: "Abandoned", tone: "neutral", meaning: "The candidate left before answering anything." },
    FAILED: { label: "Failed", tone: "danger", meaning: "The interview could not be completed." },
};

export const TONE_CLASSES: Record<StatusTone, string> = {
    neutral: "bg-slate-100 text-slate-700 border-slate-200",
    info: "bg-sky-50 text-sky-700 border-sky-200",
    progress: "bg-violet-50 text-violet-700 border-violet-200",
    warning: "bg-amber-50 text-amber-800 border-amber-200",
    success: "bg-emerald-50 text-emerald-700 border-emerald-200",
    danger: "bg-rose-50 text-rose-700 border-rose-200",
};

export const LIVE_STATUSES: readonly InterviewStatus[] = ["INVITED", "READY", "IN_PROGRESS"];
export const CANCELLABLE_STATUSES: readonly InterviewStatus[] = ["INVITED", "READY"];
export const RESENDABLE_STATUSES: readonly InterviewStatus[] = ["INVITED", "READY", "IN_PROGRESS"];
export const SETTLED_STATUSES: readonly InterviewStatus[] = [
    "APPROVED", "REJECTED", "EXPIRED", "CANCELLED", "ABANDONED", "FAILED",
];

export const QUESTION_COUNT = { min: 3, max: 10, default: 5 } as const;
export const POSITION_MAX_LENGTH = 200;
export const ANSWER_MAX_LENGTH = 4000;
export const NO_PRESSURE_LIMITS = { silencePromptSeconds: 8, answerLimitSeconds: 120, maxRepeats: null } as const;
export const REVIEW_COMMENT_MAX_LENGTH = 500;
export const API_KEY_RULE = { min: 20, max: 256, pattern: /^[A-Za-z0-9._-]+$/ } as const;

export const DEFAULT_DEPARTMENT_ID = 1;
export const POLL_INTERVAL_MS = 3000;

export const INTERVIEW_API_MODE: "demo" | "http" =
    import.meta.env.VITE_INTERVIEW_API === "demo" ? "demo" : "http";

export const INTERVIEW_PATHS = {
    hub: "/ai-interviews/guide",
    teacher: "/ai-interviews",
    teacherSettings: "/ai-interviews/settings",
    teacherNew: "/ai-interviews/new",
    teacherDetail: (id: string) => `/ai-interviews/${id}`,
    candidateJoin: "/interview/join",
} as const;

export const CANDIDATE_TOKEN_STORAGE_KEY = "interview.candidate.access";
export const DEMO_STATE_STORAGE_KEY = "interview.demo.state.v1";
