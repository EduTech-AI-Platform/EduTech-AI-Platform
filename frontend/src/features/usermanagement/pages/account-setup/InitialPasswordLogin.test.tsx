import { useState } from "react";
import { AuthProvider, useAuth } from "@/shared/auth/context/AuthContext";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RootState } from "@/shared/auth/store/store";
import { LoginPage } from "@/app/pages/auth/LoginPage";
import { authApi } from "@/shared/auth/api/auth.api";
const { dispatch } = vi.hoisted(() => ({ dispatch: vi.fn() }));
vi.mock("react-redux", () => ({ useDispatch: () => dispatch, useSelector: (selector: (state: RootState) => unknown) => selector({ auth: { isAuthenticated: false } } as RootState) }));
vi.mock("@/shared/hooks/useCurrentAccess", () => ({ useCurrentAccess: () => ({ data: { permissionCodes: [] } }) }));
vi.mock("@/shared/auth/api/auth.api", () => ({ authApi: { login: vi.fn() } }));
function ContextLogin() {
  const { login } = useAuth();
  const [done, setDone] = useState(false);
  return <><button onClick={async () => { await login({ email: "new@example.test", password: "Initial123@" }); setDone(true); }}>Context login</button>{done && <p role="status">Challenge received</p>}</>;
}
function Handoff() { const location = useLocation(); return <div role="status">{location.state?.passwordChangeToken}</div>; }
describe("Login initial-password navigation", () => {
  beforeEach(() => {
    dispatch.mockClear();
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  });
  it("navigates to the handoff without dispatching login or opening the dashboard", async () => {
    vi.mocked(authApi.login).mockResolvedValue({ token: "", email: "new@example.test", firstName: "", lastName: "", role: "", roles: [], permissions: [], rolePermissions: {}, nextAction: "CHANGE_TEMPORARY_PASSWORD", passwordChangeToken: "setup-only" });
    render(<MemoryRouter initialEntries={["/login"]}><Routes><Route path="/login" element={<LoginPage />} /><Route path="/initial-password" element={<Handoff />} /></Routes></MemoryRouter>);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "new@example.test" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Khoa05092003@" } });
    fireEvent.click(screen.getByRole("button", { name: "Login" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("setup-only"));
    expect(dispatch).not.toHaveBeenCalled();
  });
  it("does not authenticate a setup challenge through the shared AuthContext either", async () => {
    vi.mocked(authApi.login).mockResolvedValue({ token: "", email: "new@example.test", firstName: "", lastName: "", role: "", roles: [], permissions: [], rolePermissions: {}, nextAction: "CHANGE_TEMPORARY_PASSWORD", passwordChangeToken: "setup-only" });
    render(<AuthProvider><ContextLogin /></AuthProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Context login" }));
    await screen.findByText("Challenge received");
    expect(dispatch).not.toHaveBeenCalled();
  });
});
