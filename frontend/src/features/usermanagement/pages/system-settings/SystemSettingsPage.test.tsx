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

describe("System Settings merged layout", () => {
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
