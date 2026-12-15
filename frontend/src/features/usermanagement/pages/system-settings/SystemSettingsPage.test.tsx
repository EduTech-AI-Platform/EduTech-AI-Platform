import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import SystemSettingsPage from "./SystemSettingsPage";

vi.mock("@/shared/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock("./components/PasswordPolicySettings", () => ({
  PasswordPolicySettings: () => <p>Password settings panel</p>,
}));
vi.mock("./components/SecurityControlsSettings", () => ({
  SecurityControlsSettings: () => <p>Rate limit settings panel</p>,
}));

const permissions = vi.hoisted(() => ({ read: false, update: false }));
vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    hasGlobalPermission: (code: string) => code === "CV_AI_SETTINGS_READ" ? permissions.read : permissions.update,
  }),
}));
vi.mock("./components/CvAiSettingsForm", () => ({
  CvAiSettingsForm: ({ canUpdate }: { canUpdate: boolean }) => <p>{canUpdate ? "Editable AI settings" : "Read-only AI settings"}</p>,
}));

describe("System Settings merged layout", () => {
  it("shows the CV AI tab only for a global reader", () => {
    const { rerender } = render(<MemoryRouter><SystemSettingsPage /></MemoryRouter>);
    expect(screen.queryByRole("tab", { name: "AI quét CV" })).not.toBeInTheDocument();
    permissions.read = true;
    rerender(<MemoryRouter><SystemSettingsPage /></MemoryRouter>);
    fireEvent.mouseDown(screen.getByRole("tab", { name: "AI quét CV" }), { button: 0, ctrlKey: false });
    expect(screen.getByText("Read-only AI settings")).toBeInTheDocument();
    permissions.read = false;
  });
  it("keeps one shared title and both incoming settings tabs", () => {
    render(<MemoryRouter initialEntries={["/system-settings"]}><SystemSettingsPage /></MemoryRouter>);
    expect(screen.getAllByRole("heading", { level: 1, name: "System Management" })).toHaveLength(1);
    expect(screen.getByText("Rate limit settings panel")).toBeInTheDocument();
    const passwordTab = screen.getByRole("tab", { name: "Password Policy" });
    fireEvent.mouseDown(passwordTab, { button: 0, ctrlKey: false });
    expect(screen.getByText("Password settings panel")).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Security & Rate Limits" }), { button: 0, ctrlKey: false });
    expect(screen.getByText("Rate limit settings panel")).toBeInTheDocument();
  });

  it("opens password settings on the existing password policy route", () => {
    render(<MemoryRouter initialEntries={["/password-policies"]}><SystemSettingsPage /></MemoryRouter>);
    expect(screen.getByRole("tab", { name: "Password Policy" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Password settings panel")).toBeInTheDocument();
  });
});
