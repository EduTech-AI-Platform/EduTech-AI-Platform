import { describe, expect, it } from "vitest";
import type { AttemptGradingDTO } from "@/features/testmanagement/types/attemptGrading";
import {
  canRelease,
  releaseAllMessage,
} from "@/features/testmanagement/utils/attemptGrading.utils";

function grading(scoreStatus: AttemptGradingDTO["scoreStatus"]): AttemptGradingDTO {
  return {
    attemptId: "a-1",
    attemptNumber: 1,
    submittedAt: "2026-11-02T09:00:00Z",
    candidateName: "An Nguyen",
    scoreStatus,
    pendingManualCount: 0,
    items: [],
    banks: [],
  };
}

describe("canRelease", () => {
  it("allows a graded result that has not been released", () => {
    expect(canRelease(grading("DRAFT"))).toBe(true);
    expect(canRelease(grading("REVIEWED"))).toBe(true);
  });

  it("refuses everything else", () => {
    for (const status of ["PENDING_MANUAL", "NOT_GRADED", "RELEASED", "UNAVAILABLE"] as const) {
      expect(canRelease(grading(status))).toBe(false);
    }
  });
});

describe("releaseAllMessage", () => {
  it("says how many results were released", () => {
    expect(releaseAllMessage({ released: 1, waitingForManualGrading: 0, notGradedYet: 0 })).toBe("1 result released");
    expect(releaseAllMessage({ released: 4, waitingForManualGrading: 0, notGradedYet: 0 })).toBe("4 results released");
  });

  it("adds what could not be released", () => {
    expect(releaseAllMessage({ released: 2, waitingForManualGrading: 3, notGradedYet: 1 })).toBe(
      "2 results released, 3 still waiting for manual grading, 1 not graded yet",
    );
  });
});
