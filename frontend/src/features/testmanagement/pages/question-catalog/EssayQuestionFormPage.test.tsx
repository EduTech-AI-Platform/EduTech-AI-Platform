import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { ReactNode } from "react";

const api = vi.hoisted(() => ({
  questionApi: { getById: vi.fn(), update: vi.fn(), create: vi.fn() },
  questionBankApi: { getById: vi.fn() },
}));
vi.mock("@/features/testmanagement/api", () => api);
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));

import EssayQuestionFormPage from "./EssayQuestionFormPage";

const levels = [
  { levelId: "l-1", displayOrder: 1, label: "Weak", minScore: 0, maxScore: 2.99, description: "Missing ideas" },
  { levelId: "l-2", displayOrder: 2, label: "Strong", minScore: 3, maxScore: 5, description: null },
];

describe("EssayQuestionFormPage rubric levels", () => {
  it("sends the stored levels back when saving an edited question", async () => {
    api.questionBankApi.getById.mockResolvedValue({ id: "b-1", name: "Java", questionType: "ESSAY" });
    api.questionApi.getById.mockResolvedValue({ id: "q-1", bankId: "b-1", type: "ESSAY", content: "Explain OOP", rubricId: "r-1", rubricTitle: "Essay", updatedAt: "2026-12-09T09:00:00",
      rubricCriteria: [{ criterionId: "c-1", displayOrder: 1, name: "Content", description: "", maxScore: 5, levels }, { criterionId: "c-2", displayOrder: 2, name: "Style", description: "", maxScore: 5 }] });
    api.questionApi.update.mockResolvedValue({ id: "q-1" });
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/question-banks/b-1/questions/q-1/edit"]}><Routes>
      <Route path="/question-banks/:bankId/questions/:questionId/edit" element={<EssayQuestionFormPage />} />
    </Routes></MemoryRouter></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(api.questionApi.update).toHaveBeenCalled());
    const payload = api.questionApi.update.mock.calls[0][1];
    expect(payload.rubricCriteria[0].levels).toEqual([{ label: "Weak", minScore: 0, maxScore: 2.99, description: "Missing ideas" }, { label: "Strong", minScore: 3, maxScore: 5, description: "" }]);
    expect(payload.rubricCriteria[1].levels).toEqual([]);
  });

  it("explains which criterion has levels that no longer fit and where to fix them", async () => {
    api.questionApi.update.mockReset().mockRejectedValue({ response: { data: { message: "Validation failed", errors: { "rubricCriteria[0].levels[1].maxScore": ["Level score must be between 0 and the criterion maximum with at most 2 decimal places"] } } } });
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/question-banks/b-1/questions/q-1/edit"]}><Routes>
      <Route path="/question-banks/:bankId/questions/:questionId/edit" element={<EssayQuestionFormPage />} />
    </Routes></MemoryRouter></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.error.mock.calls[0][0]).toContain("Criterion 1 performance levels: Level score must be between 0 and the criterion maximum with at most 2 decimal places. Update the levels in Rubric management.");
  });

  it("marks the incomplete criterion after a failed save", async () => {
    api.questionApi.getById.mockResolvedValue({ id: "q-1", bankId: "b-1", type: "ESSAY", content: "Explain OOP", rubricId: "r-1", rubricTitle: "Essay", updatedAt: "2026-12-09T09:00:00",
      rubricCriteria: [{ criterionId: "c-1", displayOrder: 1, name: "Content", description: "", maxScore: 5 }, { criterionId: "c-2", displayOrder: 2, name: "", description: "", maxScore: 5 }] });
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/question-banks/b-1/questions/q-1/edit"]}><Routes>
      <Route path="/question-banks/:bankId/questions/:questionId/edit" element={<EssayQuestionFormPage />} />
    </Routes></MemoryRouter></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Save changes" }));
    expect(await within(screen.getByRole("region", { name: "Criterion 2" })).findByText("Incomplete")).toBeInTheDocument();
  });
});
