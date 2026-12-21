import type {
  CandidateMemberDTO,
  IssuedInvitation,
} from "@/features/testmanagement/types/candidateGroup";
import { formatDateTime } from "@/features/testmanagement/utils/candidateGroup.utils";

function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
  return /[",\r\n]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe;
}

export function invitationsToCsv(invitations: IssuedInvitation[]): string {
  const lines = [
    ["Full name", "Email", "Link", "Expires at"],
    ...invitations.map((invitation) => [
      invitation.fullName,
      invitation.email,
      invitation.link,
      formatDateTime(invitation.expiresAt),
    ]),
  ];
  return (
    lines.map((cells) => cells.map(csvCell).join(",")).join("\r\n") + "\r\n"
  );
}

export function invitationsToText(invitations: IssuedInvitation[]): string {
  return invitations
    .map((invitation) =>
      [invitation.fullName, invitation.email, invitation.link].join("\t"),
    )
    .join("\n");
}

export function csvFileName(groupName: string): string {
  const slug = groupName.trim().replace(/[^\p{L}\p{N}_-]+/gu, "-");
  return "invitations-" + (slug || "group") + ".csv";
}

export function downloadCsv(fileName: string, csv: string): void {
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function describeIssue(count: number, withLiveLink: number): string {
  if (withLiveLink === 0) {
    return (
      "Create a personal link for " +
      (count === 1 ? "1 candidate." : count + " candidates.")
    );
  }
  if (count === 1) {
    return "Create a new link for this candidate. Their previous link will stop working.";
  }
  return (
    "Create a personal link for " +
    count +
    " candidates. " +
    withLiveLink +
    (withLiveLink === 1
      ? " of them already has a link; that link"
      : " of them already have a link; those links") +
    " will stop working."
  );
}

export const MAIL_POLL_MS = 3000;

export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export function describeSend(
  count: number,
  withLiveLink: number,
  zone: string,
): string {
  const who = count === 1 ? "1 candidate" : count + " candidates";
  let text = "Send an email with a personal link to " + who + ".";
  if (withLiveLink > 0) {
    text +=
      count === 1
        ? " Their previous link will stop working."
        : " " +
          withLiveLink +
          (withLiveLink === 1
            ? " of them already has a link; that link"
            : " of them already have a link; those links") +
          " will stop working.";
  }
  return text + " Times in the email are shown in " + zone + ".";
}

export interface EmailNote {
  text: string;
  tone: "info" | "good" | "bad";
  hint?: string;
}

export function describeEmail(member: CandidateMemberDTO): EmailNote | null {
  switch (member.emailStatus) {
    case "PENDING":
      return member.emailError
        ? {
            text: "Sending email… (retrying)",
            tone: "info",
            hint: member.emailError,
          }
        : { text: "Sending email…", tone: "info" };
    case "QUEUED":
      return {
        text: "Email queued " + formatDateTime(member.emailedAt),
        tone: "good",
      };
    case "FAILED":
      return {
        text: "Email failed",
        tone: "bad",
        hint: member.emailError ?? undefined,
      };
    default:
      return null;
  }
}
