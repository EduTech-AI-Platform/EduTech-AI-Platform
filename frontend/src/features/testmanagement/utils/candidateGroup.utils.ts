import type {
  CandidateGroupDTO,
  CandidateMemberDTO,
  CreateCandidateGroupRequest,
  GroupPhase,
  InvitationStatus,
  NewGroupForm,
  ScoreStatus,
} from "@/features/testmanagement/types/candidateGroup";
import { fromDateTimeInput } from "@/features/testmanagement/utils/assessment.utils";

export const PHASE_LABEL: Record<GroupPhase, string> = {
  UPCOMING: "Upcoming",
  ONGOING: "Ongoing",
  ENDED: "Ended",
};

export const INVITATION_LABEL: Record<InvitationStatus, string> = {
  NOT_INVITED: "Not invited",
  INVITED: "Invited",
  REVOKED: "Revoked",
};

export type AttemptState =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "SUBMITTED"
  | "TIMED_OUT";

export const ATTEMPT_LABEL: Record<AttemptState, string> = {
  NOT_STARTED: "Not started",
  IN_PROGRESS: "In progress",
  SUBMITTED: "Submitted",
  TIMED_OUT: "Timed out",
};

export function attemptState(
  member: Pick<CandidateMemberDTO, "attemptStatus" | "attemptSubmitReason">,
): AttemptState {
  if (!member.attemptStatus) return "NOT_STARTED";
  if (member.attemptStatus === "IN_PROGRESS") return "IN_PROGRESS";
  return member.attemptSubmitReason === "TIMEOUT" ? "TIMED_OUT" : "SUBMITTED";
}

export function formatAttemptCount(
  used: number,
  maxAttempts?: number | null,
): string {
  return maxAttempts == null ? String(used) : used + " / " + maxAttempts;
}

export const GRADE_POLL_MS = 10000;

export const SCORE_STATUS_LABEL: Record<ScoreStatus, string> = {
  NOT_GRADED: "Not graded yet",
  PENDING_MANUAL: "Pending manual",
  DRAFT: "Draft",
  REVIEWED: "Reviewed",
  RELEASED: "Released",
  UNAVAILABLE: "Unavailable",
};

export interface ScoreView {
  score: string;
  scoreTitle?: string;
  status: string | null;
  statusTitle?: string;
}

const points = (value: number) => value.toFixed(2);

export function scoreView(
  member: Pick<
    CandidateMemberDTO,
    | "scoreStatus"
    | "autoScore"
    | "manualScore"
    | "maxScore"
    | "pendingManualCount"
  >,
): ScoreView {
  const status = member.scoreStatus;
  if (!status) return { score: "—", status: null };
  const label = SCORE_STATUS_LABEL[status];
  const manual = member.manualScore ?? 0;
  const auto = member.autoScore == null ? null : member.autoScore + manual;
  const max = member.maxScore;
  const known = auto != null && max != null && max > 0;
  switch (status) {
    case "PENDING_MANUAL":
      return {
        score: "—",
        scoreTitle: known
          ? (manual > 0 ? "Graded so far: " : "Auto-graded so far: ") +
            points(auto) +
            " / " +
            points(max) +
            " points"
          : undefined,
        status: label + " (" + (member.pendingManualCount ?? 0) + ")",
        statusTitle: "Some answers are waiting for manual grading",
      };
    case "NOT_GRADED":
      return {
        score: "—",
        status: label,
        statusTitle:
          "Grading starts a few seconds after the attempt is submitted",
      };
    case "UNAVAILABLE":
      return {
        score: "—",
        status: label,
        statusTitle: "The grading service could not be reached",
      };
    default:
      return {
        score: known ? Math.round((auto / max) * 100) + "%" : "—",
        scoreTitle: known
          ? points(auto) + " / " + points(max) + " points"
          : undefined,
        status: label,
      };
  }
}

export function filterGroups(
  groups: CandidateGroupDTO[],
  search: string,
  phase: GroupPhase | "ALL",
): CandidateGroupDTO[] {
  const text = search.trim().toLowerCase();
  return groups.filter(
    (group) =>
      (phase === "ALL" || group.phase === phase) &&
      (!text ||
        group.name.toLowerCase().includes(text) ||
        group.assessmentTitle.toLowerCase().includes(text)),
  );
}

export function formatSlot(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return "—";
  const day = (date: Date) => date.toLocaleDateString("en-GB");
  const time = (date: Date) =>
    date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return day(start) === day(end)
    ? day(start) + " · " + time(start) + " – " + time(end)
    : day(start) + " " + time(start) + " → " + day(end) + " " + time(end);
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return (
    date.toLocaleDateString("en-GB") +
    " " +
    date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
  );
}

export function checkNewGroup(form: NewGroupForm): string | null {
  if (
    !form.name.trim() ||
    !form.assessmentId ||
    !form.startsAt ||
    !form.endsAt
  ) {
    return "Enter a group name, choose an assessment and set the start and end time.";
  }
  if (new Date(form.endsAt) <= new Date(form.startsAt)) {
    return "The end time must be after the start time.";
  }
  return null;
}

export function toCreateRequest(
  form: NewGroupForm,
): CreateCandidateGroupRequest {
  return {
    name: form.name.trim(),
    assessmentId: form.assessmentId,
    startsAt: fromDateTimeInput(form.startsAt) as string,
    endsAt: fromDateTimeInput(form.endsAt) as string,
  };
}
