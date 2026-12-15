import type { ReviewAllocationPreview } from "../types/peer_review";

/** Compact deadline presentation used by the Stitch review screens. */
export function formatReviewDeadline(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const time = date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const day = date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
  return `${time} - ${day}`;
}

/** Keep two-decimal precision, omitting only an unnecessary trailing zero. */
export function formatReviewScore(value: number): string {
  return value.toFixed(2).replace(/0$/, "");
}

/** Remove internal UUIDs from labels while retaining ordinary names and human-readable codes. */
export function reviewDisplayLabel(value: string | undefined, fallback: string): string {
  return (value ?? "").replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "")
    .replace(/\s+/g, " ").trim() || fallback;
}

/** Overview counts use the newest round per assessment and type; history remains available. */
export function latestReviewRounds(rows: ReviewAllocationPreview[]): ReviewAllocationPreview[] {
  const newest = new Map<string, number>();
  for (const row of rows) {
    const key = `${row.assessmentId}:${row.type}`;
    newest.set(key, Math.max(newest.get(key) ?? 1, row.roundNumber ?? 1));
  }
  return rows.filter(row => (row.roundNumber ?? 1) === newest.get(`${row.assessmentId}:${row.type}`));
}
