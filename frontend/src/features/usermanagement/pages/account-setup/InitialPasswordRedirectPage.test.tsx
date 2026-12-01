import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import InitialPasswordRedirectPage from "./InitialPasswordRedirectPage";
vi.mock("@/shared/api/axios", () => ({ default: { defaults: { baseURL: "http://localhost:8080/api" } } }));
describe("Initial password handoff", () => {
  beforeEach(() => { vi.restoreAllMocks(); });
  it("POSTs the setup capability to the configured backend, without a query string or storage", () => {
    const submit = vi.spyOn(HTMLFormElement.prototype, "requestSubmit").mockImplementation(() => {});
    const replace = vi.spyOn(window.history, "replaceState");
    render(<MemoryRouter initialEntries={[{ pathname: "/initial-password", state: { passwordChangeToken: "setup-only" } }]}><InitialPasswordRedirectPage /></MemoryRouter>);
    const button = screen.getByRole("button", { name: "Continue to password setup" });
    const form = button.closest("form")!;
    expect(form).toHaveAttribute("method", "post");
    expect(form).toHaveAttribute("action", "http://localhost:8080/api/auth/account-setup/temporary");
    expect(new FormData(form).get("token")).toBe("setup-only");
    expect(submit).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith(expect.objectContaining({ usr: null }), "");
    expect(localStorage.getItem("passwordChangeToken")).toBeNull();
    expect(sessionStorage.getItem("passwordChangeToken")).toBeNull();
  });
  it("provides sign-in recovery instead of posting when state is missing", () => {
    const submit = vi.spyOn(HTMLFormElement.prototype, "requestSubmit").mockImplementation(() => {});
    render(<MemoryRouter initialEntries={["/initial-password"]}><InitialPasswordRedirectPage /></MemoryRouter>);
    expect(screen.getByRole("status")).toHaveTextContent("session is missing");
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/login");
    expect(submit).not.toHaveBeenCalled();
  });
});
