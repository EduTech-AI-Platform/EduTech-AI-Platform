import type { UserDTO } from "@/features/usermanagement/types";

export function isUserLocked(user: UserDTO, now = Date.now()): boolean {
  if (!user || (user.status !== "ACTIVE" && user.status !== "LOCKED")) return false;
  if (user.status === "LOCKED") return true;
  if (user.failedAttempts && user.failedAttempts >= 5) return true;
  if (user.lockoutUntil && new Date(user.lockoutUntil).getTime() > now) return true;
  return false;
}

export function activeLockoutLabel(lockoutUntil?: string | null, now = Date.now()): string | null {
  if (!lockoutUntil || !(new Date(lockoutUntil).getTime() > now)) return null;
  return ` Locked until ${new Date(lockoutUntil).toLocaleTimeString()}.`;
}
