import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CopyPasteViolationGuard } from "./CopyPasteViolationGuard";

afterEach(cleanup);

it.each([
  ["copy", "COPY", "Copying exam content is not allowed."],
  ["paste", "PASTE", "Pasting content into the exam is not allowed."],
] as const)("blocks and records %s actions", async (eventType, expectedType, warning) => {
  const onViolation = vi.fn().mockResolvedValue(undefined);
  render(<CopyPasteViolationGuard enabled onViolation={onViolation} />);
  const clipboardEvent = new Event(eventType, { bubbles: true, cancelable: true });

  act(() => { window.dispatchEvent(clipboardEvent); });

  expect(clipboardEvent.defaultPrevented).toBe(true);
  expect(screen.getByRole("alertdialog")).toHaveTextContent(warning);
  await waitFor(() => expect(onViolation).toHaveBeenCalledWith(expect.objectContaining({ eventType: expectedType })));
});
