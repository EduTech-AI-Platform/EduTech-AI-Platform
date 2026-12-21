export function exceedsCodeLimit(
  currentLength: number,
  nextLength: number,
  maxLength: number | undefined,
): boolean {
  if (maxLength === undefined) return false;
  return nextLength > maxLength && nextLength > currentLength;
}

export function codeLimitNotice(maxLength: number): string {
  return (
    "That change was not applied: the answer can be at most " +
    maxLength.toLocaleString("en-GB") +
    " characters."
  );
}
