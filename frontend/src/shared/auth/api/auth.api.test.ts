import { beforeEach, describe, expect, it, vi } from "vitest";
import axiosInstance from "@/shared/api/axios";
import { authApi } from "./auth.api";
vi.mock("@/shared/api/axios", () => ({ default: { post: vi.fn() } }));
describe("Login response branches", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  it("accepts a setup challenge without treating it as an authenticated session", async () => {
    vi.mocked(axiosInstance.post).mockResolvedValue({ data: { nextAction: "CHANGE_TEMPORARY_PASSWORD", passwordChangeToken: "setup-only" } });
    const response = await authApi.login({ email: "new@example.test", password: "Initial123@" });
    expect(response).toMatchObject({ token: "", roles: [], permissions: [], nextAction: "CHANGE_TEMPORARY_PASSWORD", passwordChangeToken: "setup-only" });
    expect(localStorage.getItem("token")).toBeNull();
  });
  it("rejects an incomplete challenge even if storage contains an old access token", async () => {
    localStorage.setItem("token", "old");
    vi.mocked(axiosInstance.post).mockResolvedValue({ data: { nextAction: "CHANGE_TEMPORARY_PASSWORD" } });
    await expect(authApi.login({ email: "new@example.test", password: "Initial123@" })).rejects.toThrow("setup session");
  });
  it("preserves normal login and two-factor branches", async () => {
    vi.mocked(axiosInstance.post).mockResolvedValueOnce({ data: { accessToken: "access", email: "user@example.test" } });
    expect((await authApi.login({ email: "user@example.test", password: "Personal123!" })).token).toBe("access");
    vi.mocked(axiosInstance.post).mockResolvedValueOnce({ data: { twoFactorRequired: true, twoFactorToken: "2fa" } });
    expect(await authApi.login({ email: "user@example.test", password: "Personal123!" })).toMatchObject({ token: "", twoFactorRequired: true, twoFactorToken: "2fa" });
  });
  it.each([false, true])("sends rememberMe to the backend and trusts the returned session mode: %s", async (rememberMe) => {
    vi.mocked(axiosInstance.post).mockResolvedValue({ data: { accessToken: "access", rememberMe } });
    const result = await authApi.login({ email: "user@example.test", password: "Personal123!", isRememberedMe: rememberMe });
    expect(axiosInstance.post).toHaveBeenLastCalledWith("/auth/login", { email: "user@example.test", password: "Personal123!", rememberMe });
    expect(result.rememberMe).toBe(rememberMe);
  });
});
