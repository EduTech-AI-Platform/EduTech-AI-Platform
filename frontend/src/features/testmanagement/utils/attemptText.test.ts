import { describe, expect, it } from "vitest";
import type { AttemptQuestionDTO } from "@/features/testmanagement/types/attempt";
import {
  MAX_ESSAY_CHARS,
  MAX_SHORT_ANSWER_CHARS,
  limitAnswerText,
  textAnswersToSend,
  truncateToWords,
  wordCount,
} from "./attemptText";

const ESSAY_ID = "essay";
const SHORT_ID = "short";
const WORD_LIMIT = 5;

const essay = (maxWords: number | null): AttemptQuestionDTO =>
  ({ id: ESSAY_ID, type: "ESSAY", maxWords }) as unknown as AttemptQuestionDTO;

const shortAnswer = {
  id: SHORT_ID,
  type: "QUIZ",
  quizType: "SHORT_ANSWER",
} as unknown as AttemptQuestionDTO;

describe("truncateToWords", () => {
  it("leaves text alone when there is no limit or it fits", () => {
    expect(truncateToWords("a b c", null)).toBe("a b c");
    expect(truncateToWords("a b c", undefined)).toBe("a b c");
    expect(truncateToWords("a b c d e", WORD_LIMIT)).toBe("a b c d e");
  });

  it("cuts after the last allowed word and drops the rest", () => {
    expect(truncateToWords("a b c d e f g", WORD_LIMIT)).toBe("a b c d e");
  });

  it("keeps the original spacing and line breaks inside the allowed words", () => {
    expect(truncateToWords("a  b\n\nc d e f", WORD_LIMIT)).toBe("a  b\n\nc d e");
  });

  it("keeps trailing whitespace typed after the last allowed word", () => {
    expect(truncateToWords("a b c d e ", WORD_LIMIT)).toBe("a b c d e ");
  });

  it("cuts a pasted wall of text to the limit", () => {
    const pasted = Array.from({ length: 500 }, (_, index) => "w" + index).join(" ");
    expect(wordCount(truncateToWords(pasted, WORD_LIMIT))).toBe(WORD_LIMIT);
  });
});

describe("limitAnswerText", () => {
  it("applies the question word limit to essays", () => {
    expect(limitAnswerText(essay(WORD_LIMIT), "a b c d e f")).toBe("a b c d e");
  });

  it("caps essays at the character ceiling when there is no word limit", () => {
    const long = "x".repeat(MAX_ESSAY_CHARS + 10);
    expect(limitAnswerText(essay(null), long)).toHaveLength(MAX_ESSAY_CHARS);
  });

  it("caps short answers at their own character limit", () => {
    const long = "x".repeat(MAX_SHORT_ANSWER_CHARS + 10);
    expect(limitAnswerText(shortAnswer, long)).toHaveLength(MAX_SHORT_ANSWER_CHARS);
  });
});

describe("textAnswersToSend", () => {
  it("never sends more words than the essay allows", () => {
    const sent = textAnswersToSend(
      [essay(WORD_LIMIT)],
      {},
      { [ESSAY_ID]: "a b c d e f g h" },
    );
    expect(sent[0].text).toBe("a b c d e");
  });
});
