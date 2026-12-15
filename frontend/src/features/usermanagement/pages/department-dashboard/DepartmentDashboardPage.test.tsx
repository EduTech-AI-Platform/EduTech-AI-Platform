import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import axiosInstance from "@/shared/api/axios";
import DepartmentDashboardPage from "./DepartmentDashboardPage";

const accessState = vi.hoisted(() => ({ email: "department-admin@example.test", departmentIds: [7] as number[] }));
vi.mock("@/shared/api/axios", () => ({ default: { get: vi.fn() } }));
vi.mock("@/shared/components/page/PageScaffold", () => ({
  PageScaffold: ({ title, children }: { title: string; children: ReactNode }) => <main><h1>{title}</h1>{children}</main>,
}));
vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    hasPermission: (permission: string) => permission === "USER_READ",
    user: { email: accessState.email },
    access: {
      permissionScopes: { USER_READ: { global: false, departmentIds: accessState.departmentIds } },
      globalPermissionCodes: [],
    },
  }),
}));

const dashboardData = {
  totalUsers: 2,
  statuses: [{ key: "ACTIVE", label: "ACTIVE", count: 2 }],
  departments: [{ key: "7", label: "Engineering", count: 2 }],
  options: [{ id: 7, name: "Engineering" }],
  generatedAt: "2026-12-07T02:00:00Z",
};

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const createTree = () => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter><DepartmentDashboardPage /></MemoryRouter>
    </QueryClientProvider>
  );
  return { ...render(createTree()), createTree };
}

describe("DepartmentDashboardPage", () => {
  beforeEach(() => {
    accessState.email = "department-admin@example.test";
    accessState.departmentIds = [7];
    vi.mocked(axiosInstance.get).mockReset();
    vi.mocked(axiosInstance.get).mockResolvedValue({ data: dashboardData } as never);
  });

  it("shows live scoped totals and links each department to its members", async () => {
    renderPage();

    expect(await screen.findByText("Total distinct users")).toBeInTheDocument();
    expect(screen.getAllByText("2").length).toBeGreaterThan(0);
    const membersLink = await screen.findByRole("link", { name: "View members" });
    expect(membersLink).toHaveAttribute("href", "/department-users?departmentId=7");
  });

  it("sends the selected department as a narrowing filter", async () => {
    renderPage();

    const filter = await screen.findByLabelText("Department scope");
    await screen.findByRole("option", { name: "Engineering" });
    fireEvent.change(filter, { target: { value: "7" } });
    expect(filter).toHaveValue("7");

    await waitFor(() => {
      expect(axiosInstance.get).toHaveBeenCalledTimes(2);
    });
    expect(axiosInstance.get).toHaveBeenLastCalledWith(
      "/usermanagement/department-dashboard",
      expect.objectContaining({ params: { departmentId: 7 }, signal: expect.any(AbortSignal) }),
    );
  });

  it("does not keep dashboard data visible after the actor's scope changes", async () => {
    const page = renderPage();
    expect(await screen.findByText("Total distinct users")).toBeInTheDocument();

    let resolveScopedRequest!: (response: { data: typeof dashboardData }) => void;
    vi.mocked(axiosInstance.get).mockImplementationOnce(() => new Promise((resolve) => { resolveScopedRequest = resolve; }) as never);
    accessState.email = "another-admin@example.test";
    accessState.departmentIds = [9];
    page.rerender(page.createTree());

    await waitFor(() => expect(axiosInstance.get).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole("status")).toHaveTextContent("Loading department data");
    expect(screen.queryByText("Total distinct users")).not.toBeInTheDocument();

    resolveScopedRequest({ data: { ...dashboardData, totalUsers: 9 } });
    expect(await screen.findByText("9")).toBeInTheDocument();
  });
});
