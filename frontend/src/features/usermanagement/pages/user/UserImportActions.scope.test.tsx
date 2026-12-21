import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserDetailLockBanner, UserInvitationAction, UserUnlockAction } from "./UserImportActions";
import type { UserDTO } from "@/features/usermanagement/types";

const access = vi.hoisted(() => ({ global: false, allowed: true }));
vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({ hasGlobalPermission: () => access.global, hasPermission: () => access.allowed }),
}));
vi.mock("@/features/usermanagement/api", () => ({ userApi: { resendInvitation: vi.fn(), unlock: vi.fn() } }));
vi.mock("@/features/usermanagement/components/trainee/TraineeCourseEnrollmentSection", () => ({
  TraineeCourseEnrollmentSection: () => null,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const invited = { id: 4, email: "invited@example.test", status: "INVITED", isActive: false } as UserDTO;
const locked = { id: 5, email: "locked@example.test", status: "LOCKED", isActive: true, failedAttempts: 5 } as UserDTO;

function renderWithQuery(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{children}</QueryClientProvider>);
}

describe("user update actions", () => {
  beforeEach(() => { access.global = false; access.allowed = true; });

  it("shows invitation resend and unlock for department-scoped USER_UPDATE", () => {
    renderWithQuery(<>
      <UserInvitationAction user={invited} showLabel />
      <UserUnlockAction user={locked} showLabel />
      <UserDetailLockBanner user={locked} />
    </>);

    expect(screen.getByRole("button", { name: /resend invitation/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /unlock account/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /reset attempts/i })).not.toBeInTheDocument();
  });

  it("shows the actions when USER_UPDATE is assigned at GLOBAL scope", () => {
    access.global = true;
    renderWithQuery(<>
      <UserInvitationAction user={invited} showLabel />
      <UserUnlockAction user={locked} showLabel />
    </>);

    expect(screen.getByRole("button", { name: /resend invitation/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /unlock account/i })).toBeInTheDocument();
  });
});
