import { AxiosError, AxiosHeaders } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import client from "./axios";
vi.mock("@/shared/auth/store/store", async () => {
  const { persistAuthStorage } = await import("@/shared/auth/auth-storage");
  return { store: { dispatch: vi.fn((action: { payload?: { token?: string; rememberMe?: boolean } }) => {
    if (action.payload?.token) persistAuthStorage({ token: action.payload.token }, action.payload.rememberMe ?? true);
  }) } };
});
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem("token", "old"); });

describe("session authentication interceptor", () => {
  it("shares refresh across concurrent failures and retries with the new access token", async () => {
    let refreshCount = 0;
    client.defaults.adapter = async config => {
      if (config.url === "/auth/refresh") {
        refreshCount++;
        await new Promise(resolve => setTimeout(resolve, 20));
        return { config, status: 200, statusText: "OK", headers: new AxiosHeaders(), data: { accessToken: "new", email: "u@example.com", firstName: "U", lastName: "Test", roles: [], permissions: [] } };
      }
      if (config.headers.Authorization !== "Bearer new") {
        throw new AxiosError("Expired", "ERR_BAD_REQUEST", config, undefined, { config, status: 401, statusText: "Unauthorized", headers: new AxiosHeaders(), data: {} });
      }
      return { config, status: 200, statusText: "OK", headers: new AxiosHeaders(), data: "success" };
    };
    const results = await Promise.all([client.get("/profile"), client.get("/me/access")]);
    expect(results.map(r => r.data)).toEqual(["success", "success"]);
    expect(refreshCount).toBe(1);
  });
  it("sends JWT to auth/me but does not attempt refresh for a failed 2FA challenge", async () => {
    const requests: string[] = [];
    client.defaults.adapter = async config => {
      requests.push(config.url!);
      if (config.url === "/auth/me") {
        expect(config.headers.Authorization).toBe("Bearer old");
        return { config, status: 200, statusText: "OK", headers: new AxiosHeaders(), data: {} };
      }
      throw new AxiosError("Invalid code", "ERR_BAD_REQUEST", config, undefined, { config, status: 401, statusText: "Unauthorized", headers: new AxiosHeaders(), data: {} });
    };
    await client.get("/auth/me");
    await expect(client.post("/auth/2fa/verify", {})).rejects.toThrow("Invalid code");
    expect(requests).toEqual(["/auth/me", "/auth/2fa/verify"]);
  });
  it("uses and refreshes an ordinary session without promoting it to persistent storage", async () => {
    localStorage.clear(); sessionStorage.setItem("token", "old-session");
    client.defaults.adapter = async config => {
      if (config.url === "/auth/refresh") {
        return { config, status: 200, statusText: "OK", headers: new AxiosHeaders(), data: { accessToken: "new-session", rememberMe: false } };
      }
      if (config.headers.Authorization !== "Bearer new-session") {
        expect(config.headers.Authorization).toBe("Bearer old-session");
        throw new AxiosError("Expired", "ERR_BAD_REQUEST", config, undefined, { config, status: 401, statusText: "Unauthorized", headers: new AxiosHeaders(), data: {} });
      }
      return { config, status: 200, statusText: "OK", headers: new AxiosHeaders(), data: "success" };
    };
    expect((await client.get("/profile")).data).toBe("success");
    expect(sessionStorage.getItem("token")).toBe("new-session");
    expect(localStorage.getItem("token")).toBeNull();
  });
});
