import type { InterviewStatus } from "../../types/interview.types";

const ALLOWED_TARGETS: Record<InterviewStatus, readonly InterviewStatus[]> = {
    INVITED: ["READY", "EXPIRED", "CANCELLED"],
    READY: ["IN_PROGRESS", "EXPIRED", "CANCELLED"],
    IN_PROGRESS: ["REPORTING", "ABANDONED", "FAILED"],
    REPORTING: ["PENDING_REVIEW", "REPORT_FAILED"],
    REPORT_FAILED: ["REPORTING", "PENDING_REVIEW", "FAILED"],
    PRACTICE_COMPLETED: [],
    PENDING_REVIEW: ["APPROVED", "REJECTED"],
    APPROVED: [],
    REJECTED: [],
    EXPIRED: [],
    CANCELLED: [],
    ABANDONED: [],
    FAILED: [],
};

export function canMoveTo(from: InterviewStatus, to: InterviewStatus): boolean {
    return ALLOWED_TARGETS[from].includes(to);
}
