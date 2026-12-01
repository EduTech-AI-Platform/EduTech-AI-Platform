import type {
  CreateInviteLinkRequest,
  InviteLinkDTO,
} from "@/features/testmanagement/types/inviteLink";
import { fromDateTimeInput } from "@/features/testmanagement/utils/assessment.utils";
import { formatDateTime } from "@/features/testmanagement/utils/candidateGroup.utils";

export const DEFAULT_MAX_PARTICIPANTS = 500;
export const MAX_PARTICIPANTS_LIMIT = 5000;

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

export interface NewLinkForm {
  name: string;
  limitTime: boolean;
  startsAt: string;
  endsAt: string;
  maxParticipants: string;
}

export const EMPTY_LINK_FORM: NewLinkForm = {
  name: "",
  limitTime: false,
  startsAt: "",
  endsAt: "",
  maxParticipants: String(DEFAULT_MAX_PARTICIPANTS),
};

export function checkNewLink(form: NewLinkForm): string | null {
  if (!form.name.trim()) return "Enter a name for the link.";
  const max = form.maxParticipants.trim();
  if (max !== "") {
    const count = Number(max);
    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count > MAX_PARTICIPANTS_LIMIT
    ) {
      return (
        "Max participants must be a whole number from 1 to " +
        MAX_PARTICIPANTS_LIMIT +
        "."
      );
    }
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

export function toCreateLinkRequest(
  form: NewLinkForm,
): CreateInviteLinkRequest {
  const max = form.maxParticipants.trim();
  return {
    name: form.name.trim(),
    startsAt: form.limitTime ? fromDateTimeInput(form.startsAt) : null,
    endsAt: form.limitTime ? fromDateTimeInput(form.endsAt) : null,
    maxParticipants: max === "" ? null : Number(max),
  };
}
