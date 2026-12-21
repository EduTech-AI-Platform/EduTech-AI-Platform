export interface TextInsertResult {
  value: string;
  nextCursor: number;
}

export function insertDictatedText(
  currentValue: string,
  dictatedText: string,
  selection?: { start: number | null; end: number | null } | null,
  mode: "cursor" | "append" | "replace" = "append",
): TextInsertResult {
  const text = dictatedText.trim();
  if (!text) {
    return { value: currentValue, nextCursor: selection?.end ?? currentValue.length };
  }
  if (mode === "replace") return { value: text, nextCursor: text.length };

  const start = selection?.start;
  const end = selection?.end;
  const validSelection =
    mode === "cursor" &&
    start !== null &&
    start !== undefined &&
    end !== null &&
    end !== undefined &&
    start >= 0 &&
    end >= start &&
    end <= currentValue.length;

  if (!validSelection) {
    const separator = currentValue && !/\s$/.test(currentValue) ? " " : "";
    const value = currentValue + separator + text;
    return { value, nextCursor: value.length };
  }

  const before = currentValue.slice(0, start);
  const after = currentValue.slice(end);
  const beforeSeparator = before && !/\s$/.test(before) ? " " : "";
  const afterSeparator = after && !/^\s/.test(after) ? " " : "";
  const value = before + beforeSeparator + text + afterSeparator + after;
  return { value, nextCursor: before.length + beforeSeparator.length + text.length };
}
