import { describe, expect, it } from "vitest";
import type { BankScoreDTO } from "@/features/testmanagement/types/attemptGrading";
import {
  bankScoreLabel,
  ungradedNote,
} from "@/features/testmanagement/utils/attemptGrading.utils";

function bank(overrides: Partial<BankScoreDTO> = {}): BankScoreDTO {
  return {
    bankId: "bank-c",
    bankName: "Bank C",
    earned: 32.941176,
    max: 40,
    ungradedCount: 0,
    ...overrides,
  };
}

describe("bank score labels", () => {
  it("shows what was earned out of the bank's share, with two decimals", () => {
    expect(bankScoreLabel(bank())).toBe("32.94 / 40.00");
    expect(bankScoreLabel(bank({ earned: 0, max: 30 }))).toBe("0.00 / 30.00");
  });

  it("says how many questions of the bank still wait for a grade", () => {
    expect(ungradedNote(bank({ ungradedCount: 1 }))).toBe(
      "1 question not graded yet",
    );
    expect(ungradedNote(bank({ ungradedCount: 3 }))).toBe(
      "3 questions not graded yet",
    );
  });
});
