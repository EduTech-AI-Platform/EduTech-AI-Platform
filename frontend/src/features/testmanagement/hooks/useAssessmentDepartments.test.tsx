import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { departmentApi } from "@/features/usermanagement/api/department.api";
import { useAssessmentDepartments } from "./useAssessmentDepartments";

vi.mock("@/features/usermanagement/api/department.api", () => ({ departmentApi: { getTree: vi.fn() } }));
vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    hasPermission: () => true,
    canAccessDepartment: (_permission: string, id: number) => id === 3,
    access: {
      permissionScopes: { INTERVIEW_CREATE: { global: false, departmentIds: [3] } },
      roleAssignments: [{ departmentId: 3, departmentName: "Engineering" }, { departmentId: 4, departmentName: "Other" }],
    },
  }),
}));

it("uses only scoped interview departments without requesting the administrative tree", async () => {
  const client = new QueryClient();
  const { result } = renderHook(() => useAssessmentDepartments("INTERVIEW_CREATE", "tree"), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
  await waitFor(() => expect(result.current.tenantOptions).toEqual([{ id: 3, name: "Engineering" }]));
  expect(departmentApi.getTree).not.toHaveBeenCalled();
});
