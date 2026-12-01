import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { traineeApi } from "@/features/coursemanagement/api/trainee.api";
import { TraineeFormModal } from "./TraineeFormModal";
vi.mock("@/features/coursemanagement/api/trainee.api", () => ({ traineeApi: { createTrainee: vi.fn(), updateTrainee: vi.fn() }, traineeQueryKeys: { all: ["trainees"] } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const trainee = { id: 7, traineeCode: "TR007", fullName: "Khoa Tran", email: "khoa@example.com", academicStatus: "STUDYING", universityGpa: 3.5 };
function mount(gpa: number) { return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}><TraineeFormModal open onOpenChange={vi.fn()} onSuccess={vi.fn()} traineeToEdit={{ ...trainee, universityGpa: gpa }} /></QueryClientProvider>); }
describe("Trainee form preflight", () => {
  beforeEach(() => { vi.clearAllMocks(); vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} }); });
  it("blocks PUT and opens the tab containing an invalid hidden field", async () => {
    mount(5);
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() => expect(screen.getByLabelText(/University GPA/)).toHaveAttribute("aria-invalid", "true"));
    expect(traineeApi.updateTrainee).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByLabelText(/University GPA/)).toHaveFocus());
  });
  it("preserves valid editing payload", async () => {
    vi.mocked(traineeApi.updateTrainee).mockResolvedValue(trainee);
    mount(3.5);
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() => expect(traineeApi.updateTrainee).toHaveBeenCalledWith(7, expect.objectContaining({ traineeCode: "TR007", universityGpa: 3.5, email: "khoa@example.com" })));
  });
});
