import type { AddCandidatesResponse } from "@/features/testmanagement/types/candidateGroup";

export const MAX_CANDIDATES_PER_BATCH = 200;

const MAX_EMAIL_LENGTH = 254;
const MAX_NAME_LENGTH = 150;

export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export type ParsedRow =
  | { line: number; ok: true; email: string; fullName: string }
  | { line: number; ok: false; raw: string; reason: string };

export function parseCandidateLines(text: string): ParsedRow[] {
  const seen = new Map<string, number>();
  const rows: ParsedRow[] = [];

  text.split(/\r?\n/).forEach((raw, index) => {
    if (!raw.trim()) return;
    const line = index + 1;
    const cut = raw.search(/[,\t]/);
    const email = (cut === -1 ? raw : raw.slice(0, cut)).trim().toLowerCase();
    const fullName = (cut === -1 ? "" : raw.slice(cut + 1))
      .trim()
      .replace(/\s+/g, " ");
    const problem = (reason: string): ParsedRow => ({
      line,
      ok: false,
      raw: raw.trim(),
      reason,
    });

    if (!EMAIL_PATTERN.test(email) || email.length > MAX_EMAIL_LENGTH) {
      rows.push(problem("Invalid email"));
    } else if (!fullName) {
      rows.push(problem("Name is missing"));
    } else if (fullName.length > MAX_NAME_LENGTH) {
      rows.push(
        problem("Name is longer than " + MAX_NAME_LENGTH + " characters"),
      );
    } else if (seen.has(email)) {
      rows.push(problem("Same email as line " + seen.get(email)));
    } else {
      seen.set(email, line);
      rows.push({ line, ok: true, email, fullName });
    }
  });

  return rows;
}

export function describeAddResult(
  groupName: string,
  result: AddCandidatesResponse,
): string {
  const added =
    result.added === 1 ? "1 candidate" : result.added + " candidates";
  const skipped =
    result.skipped > 0 ? " · " + result.skipped + " already in the group" : "";
  return "Added " + added + " to " + groupName + skipped;
}
