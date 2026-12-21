import type {
  CandidateMemberDTO,
  InvitationEmailStatus,
} from "@/features/testmanagement/types/candidateGroup";
import type { LinkInvitationResultDTO } from "@/features/testmanagement/types/inviteLink";
import { studentsText } from "@/features/testmanagement/utils/inviteLink.utils";

export type InviteBlock = "REVOKED" | "TAKING_EXAM";

export const INVITE_BLOCK_LABEL: Record<InviteBlock, string> = {
  REVOKED: "Access withdrawn",
  TAKING_EXAM: "Taking the exam now",
};

const NOT_EMAILED: InvitationEmailStatus[] = ["NOT_SENT", "FAILED"];

export function inviteBlock(member: CandidateMemberDTO): InviteBlock | null {
  if (member.invitationStatus === "REVOKED") return "REVOKED";
  if (member.attemptStatus === "IN_PROGRESS") return "TAKING_EXAM";
  return null;
}

export function invitableIds(members: CandidateMemberDTO[]): string[] {
  return members.filter((member) => inviteBlock(member) === null).map(idOf);
}

export function notYetEmailedIds(members: CandidateMemberDTO[]): string[] {
  return members
    .filter((member) => inviteBlock(member) === null)
    .filter((member) => NOT_EMAILED.includes(member.emailStatus ?? "NOT_SENT"))
    .map(idOf);
}

export function countWithLiveLink(
  members: CandidateMemberDTO[],
  chosenIds: string[],
): number {
  return members.filter(
    (member) =>
      chosenIds.includes(member.id) && member.invitationStatus === "INVITED",
  ).length;
}

export function sentSummary(result: LinkInvitationResultDTO): string {
  const parts = [
    result.scheduled === 0
      ? "No invitation was sent."
      : "Invitations are being sent to " + studentsText(result.scheduled) + ".",
  ];
  if (result.skippedTakingExam > 0) {
    parts.push(
      studentsText(result.skippedTakingExam) +
        " skipped because they are taking the exam now.",
    );
  }
  if (result.skippedRevoked > 0) {
    parts.push(
      studentsText(result.skippedRevoked) +
        " skipped because their access is withdrawn.",
    );
  }
  return parts.join(" ");
}

function idOf(member: CandidateMemberDTO): string {
  return member.id;
}
