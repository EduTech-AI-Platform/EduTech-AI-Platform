import type { ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { passwordPolicyApi, securitySettingApi } from "@/features/usermanagement/api";
import { PasswordPolicySettings } from "./PasswordPolicySettings";
import { SecurityControlsSettings } from "./SecurityControlsSettings";

vi.mock("@/features/usermanagement/api", () => ({ passwordPolicyApi: { get: vi.fn(), update: vi.fn() }, securitySettingApi: { get: vi.fn(), update: vi.fn() } }));
vi.mock("@/shared/notification", () => ({ useNotificationListener: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
function mount(children: ReactNode) { return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>{children}</QueryClientProvider>); }

describe("Settings form fixed actions", () => {
  beforeEach(() => { vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} }); });
  it("keeps password policy save outside the scroll region and submits the same values", async () => {
    const policy = { id: 1, name: "Policy", minLength: 9, maxLength: 20, requireUppercase: true, requireLowercase: true, requireDigit: true, requireSpecialChar: false };
    vi.mocked(passwordPolicyApi.get).mockResolvedValue(policy);
    vi.mocked(passwordPolicyApi.update).mockResolvedValue(policy);
    const { container } = mount(<PasswordPolicySettings />);
    await waitFor(() => expect(screen.getByLabelText("Minimum Length")).toHaveValue(9));
    const save = screen.getByRole("button", { name: "Save Policy" });
    expect(container.querySelector(".app-form-body")).not.toContainElement(save);
    fireEvent.click(save);
    await waitFor(() => expect(passwordPolicyApi.update).toHaveBeenCalledWith(policy));
    expect(container.querySelectorAll("form form")).toHaveLength(0);
  });
  it("keeps security controls save outside the scroll region and retains its payload", async () => {
    const settings = { id: 1, rateLimitEnabled: true, rateLimitWindowSeconds: 60, rateLimitWarningThreshold: 60, rateLimitBlockThreshold: 120, rateLimitCooldownSeconds: 120, rateLimitWarningCooldownSeconds: 30, maxFailedLoginAttempts: 6, lockoutDurationMinutes: 15 };
    vi.mocked(securitySettingApi.get).mockResolvedValue(settings);
    vi.mocked(securitySettingApi.update).mockResolvedValue(settings);
    const { container } = mount(<SecurityControlsSettings />);
    await waitFor(() => expect(screen.getByLabelText("Max Failed Password Attempts")).toHaveValue(6));
    const save = screen.getByRole("button", { name: "Save Security Controls" });
    expect(container.querySelector(".app-form-body")).not.toContainElement(save);
    fireEvent.click(save);
    await waitFor(() => expect(securitySettingApi.update).toHaveBeenCalledWith(settings));
  });
});
