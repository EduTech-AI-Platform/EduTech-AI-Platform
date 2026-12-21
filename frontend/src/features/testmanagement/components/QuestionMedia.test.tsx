import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { getQuestionMedia } from "@/features/testmanagement/api/questionMedia.api";
import { QuestionMediaContext } from "./QuestionMediaContext";
import { renderQuestionMediaText } from "./renderQuestionMedia";

vi.mock("@/features/testmanagement/api/questionMedia.api", () => ({ getQuestionMedia: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("requests a temporary URL with the guest attempt context and renders the returned media type", async () => {
  vi.mocked(getQuestionMedia).mockResolvedValue({ url: "https://example.test/signed", contentType: "audio/mpeg" });
  render(<QuestionMediaContext.Provider value={{ params: { attemptId: "attempt" }, guest: true }}>
    {renderQuestionMediaText("Listen ![audio](media://12345678-1234-1234-1234-123456789abc)")}
  </QuestionMediaContext.Provider>);
  await waitFor(() => expect(getQuestionMedia).toHaveBeenCalledWith("12345678-1234-1234-1234-123456789abc", { attemptId: "attempt" }, true));
  await waitFor(() => expect(document.querySelector("audio")).toHaveAttribute("src", "https://example.test/signed"));
  expect(screen.getByText("Listen")).toBeInTheDocument();
});
