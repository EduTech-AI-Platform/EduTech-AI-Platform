import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import http from "@/shared/api/axios";
import { InstructorAllocationDialog } from "./InstructorAllocationDialog";
vi.mock("@/shared/api/axios", () => ({ default: { post: vi.fn() } }));
beforeEach(() => vi.resetAllMocks());
function show(bound = true) {
  return render(<QueryClientProvider client={new QueryClient()}><InstructorAllocationDialog onClose={vi.fn()} options={{ assessments: [{ id: "assessment", title: "Java", learners: [], rubricId: bound ? "rubric" : null, rubricVersionNumber: bound ? 7 : null }], rubrics: [], assignments: {} }} /></QueryClientProvider>);
}
it("allocates direct grading with the bound rubric and no client-selected instructor", async () => {
  vi.mocked(http.post).mockResolvedValue({ data: { createdCount: 2, reusedCount: 0 } });
  show();
  fireEvent.click(screen.getByRole("button", { name: "Assign to responsible instructor" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Created 2");
  expect(http.post).toHaveBeenCalledExactlyOnceWith("/api/v1/answer-reviews/assignments", { assessmentId: "assessment", rubricId: "rubric", versionNumber: 7, anonymous: false, dueAt: null }, { baseURL: "/grading-api", params: { type: "INSTRUCTOR" } });
});
it("blocks creating instructor grading when the assessment has no rubric version", () => {
  show(false);
  expect(screen.getByRole("button", { name: "Assign to responsible instructor" })).toBeDisabled();
  expect(http.post).not.toHaveBeenCalled();
});
