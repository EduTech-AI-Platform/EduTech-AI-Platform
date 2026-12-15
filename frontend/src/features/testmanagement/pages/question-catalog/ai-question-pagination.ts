export function appendDraftPageKeys(current: Record<number, string[]>, firstIndex: number, keys: string[]): Record<number, string[]> {
  const pages = { ...current };
  keys.forEach((key, index) => {
    const page = Math.floor((firstIndex + index) / 10);
    pages[page] = [...(pages[page] ?? []), key];
  });
  return pages;
}
