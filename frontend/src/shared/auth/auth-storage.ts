// Auth-only keys: theme and other application preferences must remain untouched.
const AUTH_STORAGE_KEYS = [
  "token", "email", "firstName", "lastName", "role", "roles", "permissions", "rolePermissions", "rememberMe",
];

function activeStorage(): Storage {
  if (sessionStorage.getItem("token")) return sessionStorage;
  if (localStorage.getItem("token")) return localStorage;
  return sessionStorage;
}

export function getAuthStorageItem(key: string): string | null {
  return activeStorage().getItem(key);
}

export function getStoredRememberMe(): boolean {
  return Boolean(localStorage.getItem("token")) && !sessionStorage.getItem("token");
}

export function clearAuthStorage(): void {
  for (const key of AUTH_STORAGE_KEYS) {
    sessionStorage.removeItem(key);
    localStorage.removeItem(key);
  }
}

export function persistAuthStorage(values: Readonly<Record<string, string>>, rememberMe: boolean): void {
  clearAuthStorage();
  const target = rememberMe ? localStorage : sessionStorage;
  for (const key of AUTH_STORAGE_KEYS) {
    if (key !== "rememberMe" && values[key] !== undefined) target.setItem(key, values[key]);
  }
  target.setItem("rememberMe", String(rememberMe));
}
