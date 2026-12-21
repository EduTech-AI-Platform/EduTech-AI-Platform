import { getAuthStorageItem } from "@/shared/auth/auth-storage";

function key(form: string): string | null {
  const email = getAuthStorageItem("email")?.trim().toLowerCase();
  return email ? `interview-draft:v1:${email}:${form}` : null;
}

export function canStoreInterviewDraft(): boolean {
  try {
    if (!key("test")) return false;
    const probe = "interview-draft:storage-check";
    sessionStorage.setItem(probe, "1");
    sessionStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

export function readInterviewDraft<T extends object>(form: string, defaults: T): T {
  try {
    const storageKey = key(form);
    const raw = storageKey && sessionStorage.getItem(storageKey);
    if (!raw) return defaults;
    const data: unknown = JSON.parse(raw);
    return data && typeof data === "object" && !Array.isArray(data) ? { ...defaults, ...data } : defaults;
  } catch {
    return defaults;
  }
}

export function saveInterviewDraft(form: string, data: object): boolean {
  try {
    const storageKey = key(form);
    if (!storageKey) return false;
    sessionStorage.setItem(storageKey, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearInterviewDraft(form: string): void {
  try {
    const storageKey = key(form);
    if (storageKey) sessionStorage.removeItem(storageKey);
  } catch {
    // Storage may be unavailable.
  }
}
