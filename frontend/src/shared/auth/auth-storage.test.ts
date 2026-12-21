import { beforeEach, describe, expect, it, vi } from "vitest";
import reducer, { setLogin, setLogout } from "./store/authSlice";
import { getAuthStorageItem, getStoredRememberMe } from "./auth-storage";
import type { LoginResponse } from "./types/auth";

const user = (rememberMe?: boolean): LoginResponse => ({ token: "access", email: "user@example.test", firstName: "User", lastName: "Test", role: "STAFF", roles: ["STAFF"], permissions: ["USER_READ"], rolePermissions: {}, rememberMe });
beforeEach(() => { sessionStorage.clear(); localStorage.clear(); });
describe("Authentication persistence", () => {
  it("stores ordinary login in sessionStorage and supplies the token to shared consumers", () => {
    reducer(undefined, setLogin(user(false)));
    expect(sessionStorage.getItem("token")).toBe("access");
    expect(localStorage.getItem("token")).toBeNull();
    expect(getAuthStorageItem("email")).toBe("user@example.test");
    expect(getStoredRememberMe()).toBe(false);
  });
  it("restores remembered login after session storage is cleared", async () => {
    reducer(undefined, setLogin(user(true)));
    sessionStorage.clear(); vi.resetModules();
    const { default: restored } = await import("./store/authSlice");
    expect(restored(undefined, { type: "init" })).toMatchObject({ token: "access", isAuthenticated: true, role: "STAFF" });
    expect(getStoredRememberMe()).toBe(true);
  });
  it("does not restore an ordinary login after its tab session storage is gone", async () => {
    reducer(undefined, setLogin(user(false)));
    sessionStorage.clear(); vi.resetModules();
    const { default: restored } = await import("./store/authSlice");
    expect(restored(undefined, { type: "init" }).isAuthenticated).toBe(false);
  });
  it.each([false, true])("retains mode across a profile update without persistence metadata: %s", (rememberMe) => {
    let state = reducer(undefined, setLogin(user(rememberMe)));
    state = reducer(state, setLogin({ ...user(), token: "rotated" }));
    expect(getStoredRememberMe()).toBe(rememberMe);
    expect(getAuthStorageItem("token")).toBe("rotated"); expect(state.isAuthenticated).toBe(true);
  });
  it("switches storage mode without leaving an old token in the other bank", () => {
    let state = reducer(undefined, setLogin(user(true)));
    state = reducer(state, setLogin({ ...user(false), token: "ordinary" }));
    expect(localStorage.getItem("token")).toBeNull(); expect(sessionStorage.getItem("token")).toBe("ordinary");
    reducer(state, setLogin(user(true)));
    expect(sessionStorage.getItem("token")).toBeNull(); expect(localStorage.getItem("token")).toBe("access");
  });
  it("logout clears both banks but preserves unrelated preferences", () => {
    const state = reducer(undefined, setLogin(user(true)));
    sessionStorage.setItem("token", "stale"); localStorage.setItem("theme", "dark");
    expect(reducer(state, setLogout()).isAuthenticated).toBe(false);
    expect(sessionStorage.getItem("token")).toBeNull(); expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("theme")).toBe("dark");
  });
});
