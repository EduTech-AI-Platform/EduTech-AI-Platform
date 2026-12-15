import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { assessmentApi } from "../../api/assessment.api";
import { assessmentCategoryApi } from "../../api/assessment_category.api";
import type { AssessmentDTO } from "../../types/assessment";
import AssessmentEditPage from "./AssessmentEditPage";

vi.mock("../../api/assessment.api", () => ({ assessmentApi: {
  getById: vi.fn(), getBankOptions: vi.fn(), getBankQuestionStats: vi.fn(), update: vi.fn(),
} }));
vi.mock("../../api/assessment_category.api", () => ({ assessmentCategoryApi: { getPage: vi.fn() } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));

const assessment: AssessmentDTO = {
  id: "exam", title: "Exam", type: "QUIZ", contentTypes: ["QUIZ"], categoryId: "1",
  status: "DRAFT", durationMinutes: 30, questionCount: 2, isActive: true,
  banks: [{ bankId: "bank", bankName: "Bank", questionCount: 2, easyCount: 2, mediumCount: 0, hardCount: 0,
    easyPoints: 2.5, mediumPoints: null, hardPoints: null, weightPercent: 100, questions: [] }],
};

function openEditor() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={["/assessments/exam/edit"]}><Routes>
      <Route path="/assessments/:id/edit" element={<AssessmentEditPage />} />
      <Route path="/assessments/:id" element={<div>Saved assessment</div>} />
    </Routes></MemoryRouter>
  </QueryClientProvider>);
}

describe("Assessment edit scoring payload", () => {
  beforeEach(() => {
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    vi.mocked(assessmentApi.getById).mockResolvedValue(assessment);
    vi.mocked(assessmentApi.getBankOptions).mockResolvedValue([{ id: "bank", name: "Bank", questionType: "QUIZ", status: "PUBLISHED" }]);
    vi.mocked(assessmentApi.getBankQuestionStats).mockResolvedValue([{ bankId: "bank", bankName: "Bank", questionType: "QUIZ",
      availableQuestionCount: 5, availableEasyCount: 5, availableMediumCount: 0, availableHardCount: 0,
      easyMinPoints: 1, easyMaxPoints: 1 }]);
    vi.mocked(assessmentCategoryApi.getPage).mockResolvedValue({
      content: [{ id: 1, name: "Category" }], items: [], page: 0, size: 100,
      totalPages: 1, totalElements: 1, hasNext: false, hasPrevious: false,
    });
    vi.mocked(assessmentApi.update).mockResolvedValue(assessment);
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it("loads scoring, shows original points and sends edited overrides", async () => {
    openEditor();
    const points = await screen.findByLabelText("Easy points/question");
    await screen.findByRole("group", { name: /Easy.*2\/5/ });
    expect(points).toHaveValue(2.5);
    expect(screen.getByLabelText("Assessment weight (%)")).toHaveValue(100);
    fireEvent.change(points, { target: { value: "3.25" } });
    fireEvent.submit(points.closest("form")!);
    await waitFor(() => expect(assessmentApi.update).toHaveBeenCalledWith("exam", expect.objectContaining({
      banks: [expect.objectContaining({ easyPoints: 3.25, mediumPoints: null, hardPoints: null, weightPercent: 100 })],
    })));
  });

  it("does not save percentages below 100 and lets an override be cleared", async () => {
    openEditor();
    const points = await screen.findByLabelText("Easy points/question");
    await screen.findByRole("group", { name: /Easy.*2\/5/ });
    fireEvent.change(points, { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Assessment weight (%)"), { target: { value: "90" } });
    fireEvent.submit(points.closest("form")!);
    expect(assessmentApi.update).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith("Question bank weights must total exactly 100%.");
    fireEvent.change(screen.getByLabelText("Assessment weight (%)"), { target: { value: "100" } });
    fireEvent.submit(points.closest("form")!);
    await waitFor(() => expect(assessmentApi.update).toHaveBeenCalledWith("exam", expect.objectContaining({
      banks: [expect.objectContaining({ easyPoints: null, weightPercent: 100 })],
    })));
  });
});
