import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuditHistoryButton } from "./AuditHistoryButton";
import { resolveAuditModuleForPath } from "./audit-history-context";

const fixture = vi.hoisted(() => ({
  role: "ADMIN",
  activeRole: "ADMIN" as string | null,
  getPage: vi.fn(),
  getDistinctModules: vi.fn(),
}));

vi.mock("react-redux", () => ({
  useSelector: (selector: (state: { auth: { role: string } }) => unknown) =>
    selector({ auth: { role: fixture.role } }),
}));

vi.mock("@/shared/auth/context/RoleSwitchContext", () => ({
  useRoleSwitch: () => ({ activeRole: fixture.activeRole }),
}));

vi.mock("@/features/usermanagement/api", () => ({
  auditApi: {
    getPage: (...args: unknown[]) => fixture.getPage(...args),
    getDistinctModules: (...args: unknown[]) => fixture.getDistinctModules(...args),
  },
}));

function renderAt(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <AuditHistoryButton />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("resolveAuditModuleForPath", () => {
  it("maps feature routes to their expected audit modules", () => {
    expect(resolveAuditModuleForPath("/user-reports")).toEqual({
      module: "USER_REPORT",
      label: "User Reports",
    });
    expect(resolveAuditModuleForPath("/users/import")).toEqual({
      module: "USER_IMPORT",
      label: "User Import",
    });
    expect(resolveAuditModuleForPath("/users")).toEqual({
      module: "USER",
      label: "Users",
    });
    expect(resolveAuditModuleForPath("/audits")).toBeNull();
  });
});

describe("AuditHistoryButton", () => {
  beforeEach(() => {
    fixture.role = "ADMIN";
    fixture.activeRole = "ADMIN";
    vi.clearAllMocks();
    fixture.getDistinctModules.mockResolvedValue(["USER", "USER_REPORT", "ROLE"]);
    fixture.getPage.mockResolvedValue({
      content: [
        {
          id: 101,
          module: "USER_REPORT",
          actor: "admin@fpt.edu.vn",
          action: "USER_REPORT_EXPORT",
          object: "user-report.xlsx",
          result: "Success",
          description: "Exported user report",
          createdAt: "2026-12-08T10:00:00Z",
        },
      ],
      totalElements: 1,
      totalPages: 1,
    });
  });

  it("hides the button for non-admin roles", () => {
    fixture.role = "INSTRUCTOR";
    fixture.activeRole = "INSTRUCTOR";

    const { container } = renderAt("/user-reports");
    expect(container.firstChild).toBeNull();
    expect(fixture.getPage).not.toHaveBeenCalled();
  });

  it("opens on /user-reports pre-filtered to USER_REPORT and renders audit entries", async () => {
    renderAt("/user-reports");

    const trigger = screen.getByRole("button", { name: "Audit History (User Reports)" });
    expect(trigger).toBeInTheDocument();

    fireEvent.click(trigger);

    await waitFor(() => {
      expect(fixture.getPage).toHaveBeenCalledWith(
        { page: 0, size: 10, sort: ["createdAt,desc"] },
        undefined,
        { module: "USER_REPORT" },
      );
    });

    expect(await screen.findByText("USER_REPORT_EXPORT")).toBeInTheDocument();
    expect(screen.getByText("admin@fpt.edu.vn")).toBeInTheDocument();
  });
});
