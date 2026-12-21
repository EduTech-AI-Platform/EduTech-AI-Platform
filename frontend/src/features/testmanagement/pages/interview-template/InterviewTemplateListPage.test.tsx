import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import InterviewTemplateListPage from "./InterviewTemplateListPage";
import { interviewTemplateApi } from "@/features/testmanagement/api/interview-template.api";

vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({ hasPermission: () => true }) }));
vi.mock("@/features/testmanagement/hooks/useAssessmentDepartments", () => ({ useAssessmentDepartments: () => ({ tenantOptions: [{ id: 10, name: "Training" }] }) }));
vi.mock("@/features/testmanagement/api/interview-template.api", () => ({ interviewTemplateApi: { list: vi.fn(), archive: vi.fn() } }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("sends search and department filters to the paginated API", async () => {
  vi.mocked(interviewTemplateApi.list).mockResolvedValue({ content: [], number: 0, totalPages: 0, totalElements: 0 });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><InterviewTemplateListPage /></MemoryRouter></QueryClientProvider>);
  fireEvent.change(screen.getByLabelText("Department"), { target: { value: "10" } });
  fireEvent.change(screen.getByLabelText("Search"), { target: { value: "Java" } });
  await waitFor(() => expect(interviewTemplateApi.list).toHaveBeenLastCalledWith(0, { search: "Java", departmentId: 10 }));
  expect(await screen.findByText("No templates match your filters.")).toBeInTheDocument();
});
