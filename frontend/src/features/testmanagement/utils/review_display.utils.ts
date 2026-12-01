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
