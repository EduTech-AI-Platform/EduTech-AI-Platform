import { expect, it } from "vitest";
import { appendDraftPageKeys } from "./ai-question-pagination";

it("places generated drafts across pages without skipping a page", () => {
  const initial = { 0: Array.from({ length: 9 }, (_, index) => `old-${index}`) };
  const result = appendDraftPageKeys(initial, 9, ["new-1", "new-2", "new-3"]);
  expect(result[0]).toHaveLength(10);
  expect(result[1]).toEqual(["new-2", "new-3"]);
  expect(initial[0]).toHaveLength(9);
});
