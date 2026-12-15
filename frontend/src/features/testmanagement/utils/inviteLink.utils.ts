import type {
  ClassOptionDTO,
  CreateInviteLinkRequest,
  InviteLinkDTO,
  LinkAudience,
  UpdateInviteLinkRequest,
} from "@/features/testmanagement/types/inviteLink";
import {
  fromDateTimeInput,
  toDateTimeInput,
} from "@/features/testmanagement/utils/assessment.utils";
import { formatDateTime } from "@/features/testmanagement/utils/candidateGroup.utils";

export const DEFAULT_MAX_PARTICIPANTS = 100;
export const MAX_PARTICIPANTS_LIMIT = 5000;
export const NAME_MIN_LENGTH = 3;
export const NAME_MAX_LENGTH = 60;

export const INVITE_LINK_FIELD_LABELS: Record<string, string> = {
  name: "Link name",
  startsAt: "Opens",
  endsAt: "Closes",
  maxParticipants: "Max candidates",
  passScorePercent: "Pass score",
  highScorePercent: "High score",
  audience: "Who can join",
  trainingClassId: "Class",
  assessmentId: "Assessment",
  status: "Link",
};

export type LinkState = "OPEN" | "UPCOMING" | "EXPIRED" | "REVOKED";

export const LINK_STATE_LABEL: Record<LinkState, string> = {
  OPEN: "Open",
  UPCOMING: "Not open yet",
  EXPIRED: "Expired",
  REVOKED: "Revoked",
};

export function linkState(
  link: Pick<InviteLinkDTO, "status" | "phase">,
): LinkState {
  if (link.status === "REVOKED") return "REVOKED";
  if (link.phase === "UPCOMING") return "UPCOMING";
  if (link.phase === "ENDED") return "EXPIRED";
  return "OPEN";
}

export function formatLinkWindow(
  startsAt?: string | null,
  endsAt?: string | null,
): string {
  if (startsAt && endsAt) {
    return formatDateTime(startsAt) + " → " + formatDateTime(endsAt);
  }
  if (startsAt) return "From " + formatDateTime(startsAt);
  if (endsAt) return "Until " + formatDateTime(endsAt);
  return "No time limit";
}

export function shortAccessCode(code: string): string {
  return code.length <= 12 ? code : code.slice(0, 6) + "…" + code.slice(-4);
}

export function studentsText(count: number): string {
  return count === 1 ? "1 student" : count + " students";
}

export interface NewLinkForm {
  name: string;
  audience: LinkAudience;
  trainingClass: ClassOptionDTO | null;
  limitTime: boolean;
  startsAt: string;
  endsAt: string;
  maxParticipants: string;
  passScore: string;
  highScore: string;
}

export const EMPTY_LINK_FORM: NewLinkForm = {
  name: "",
  audience: "EXTERNAL",
  trainingClass: null,
  limitTime: false,
  startsAt: "",
  endsAt: "",
  maxParticipants: String(DEFAULT_MAX_PARTICIPANTS),
  passScore: "",
  highScore: "",
};

function wholePercent(text: string): number | null {
  const value = text.trim();
  if (value === "") return null;
  const number = Number(value);
  return Number.isInteger(number) ? number : Number.NaN;
}

export function checkNewLink(form: NewLinkForm): string | null {
  const name = form.name.trim();
  if (name.length < NAME_MIN_LENGTH || name.length > NAME_MAX_LENGTH) {
    return (
      "The link name must be " +
      NAME_MIN_LENGTH +
      " to " +
      NAME_MAX_LENGTH +
      " characters."
    );
  }
  if (form.audience === "INTERNAL" && !form.trainingClass) {
    return "Choose the class this link is for.";
  }
  const max = form.maxParticipants.trim();
  if (max !== "") {
    const count = Number(max);
    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count > MAX_PARTICIPANTS_LIMIT
    ) {
      return (
        "Max candidates must be a whole number from 1 to " +
        MAX_PARTICIPANTS_LIMIT +
        "."
      );
    }
  }
  const pass = wholePercent(form.passScore);
  const high = wholePercent(form.highScore);
  for (const value of [pass, high]) {
    if (value !== null && (Number.isNaN(value) || value < 1 || value > 100)) {
      return "Scores must be whole percentages from 1 to 100.";
    }
  }
  if (high !== null && pass === null) {
    return "Set a pass score before a high score.";
  }
  if (high !== null && pass !== null && high <= pass) {
    return "The high score must be above the pass score.";
  }
  if (
    form.limitTime &&
    form.startsAt &&
    form.endsAt &&
    new Date(form.endsAt) <= new Date(form.startsAt)
  ) {
    return "The end time must be after the start time.";
  }
  return null;
}

export function formFromLink(link: InviteLinkDTO): NewLinkForm {
  return {
    name: link.name,
    audience: link.audience ?? "EXTERNAL",
    trainingClass:
      link.trainingClassId == null
        ? null
        : {
            id: link.trainingClassId,
            code: "",
            name: link.trainingClassName ?? "",
            status: "",
            traineeCount: link.participantCount,
          },
    limitTime: Boolean(link.startsAt || link.endsAt),
    startsAt: toDateTimeInput(link.startsAt),
    endsAt: toDateTimeInput(link.endsAt),
    maxParticipants: String(link.maxParticipants),
    passScore:
      link.passScorePercent == null ? "" : String(link.passScorePercent),
    highScore:
      link.highScorePercent == null ? "" : String(link.highScorePercent),
  };
}

export function duplicateName(name: string): string {
  const suffix = " copy";
  return name.slice(0, NAME_MAX_LENGTH - suffix.length).trimEnd() + suffix;
}

export function duplicateForm(link: InviteLinkDTO): NewLinkForm {
  return {
    ...formFromLink(link),
    name: duplicateName(link.name),
    limitTime: false,
    startsAt: "",
    endsAt: "",
  };
}

export function toUpdateLinkRequest(
  form: NewLinkForm,
): UpdateInviteLinkRequest {
  const request = toCreateLinkRequest(form);
  return {
    name: request.name,
    startsAt: request.startsAt,
    endsAt: request.endsAt,
    maxParticipants: request.maxParticipants ?? DEFAULT_MAX_PARTICIPANTS,
    passScorePercent: request.passScorePercent,
    highScorePercent: request.highScorePercent,
  };
}

export function toCreateLinkRequest(
  form: NewLinkForm,
): CreateInviteLinkRequest {
  const max = form.maxParticipants.trim();
  return {
    name: form.name.trim().replace(/\s+/g, " "),
    startsAt: form.limitTime ? fromDateTimeInput(form.startsAt) : null,
    endsAt: form.limitTime ? fromDateTimeInput(form.endsAt) : null,
    maxParticipants: max === "" ? null : Number(max),
    passScorePercent: wholePercent(form.passScore),
    highScorePercent: wholePercent(form.highScore),
    audience: form.audience,
    trainingClassId:
      form.audience === "INTERNAL" ? (form.trainingClass?.id ?? null) : null,
  };
}
