import { expect, it } from "vitest";
import { friendlyError } from "./friendly-error";

it.each([undefined, "", "PROMPT_VIDEO F10", "POLICY_REJECTED", "REJECT", "CLARIFY", "ffmpeg: exit code 1", "Empty speaker notes"])(
  "turns %s into a safe, nonempty message",
  message => {
    const result = friendlyError(message);
    expect(result.trim()).not.toBe("");
    expect(result).not.toMatch(/PROMPT_VIDEO|F10|POLICY_REJECTED|CLARIFY|ffmpeg/i);
  },
);

it("gives different guidance for policy, clarification and rendering errors", () => {
  expect(friendlyError("POLICY_REJECTED")).toMatch(/educational topic/);
  expect(friendlyError("CLARIFY")).toMatch(/description/);
  expect(friendlyError("ffmpeg failed")).toMatch(/rendered/);
});
