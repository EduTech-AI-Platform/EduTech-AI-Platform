import { useMemo } from "react";
import { jwtDecode } from "jwt-decode";
import { getAuthStorageItem } from "@/shared/auth/auth-storage";
import { usePermissions } from "@/shared/hooks/usePermissions";

interface ForumJwtPayload {
  uid?: string | number;
  roles?: string[];
  role?: string;
  email?: string;
}

const normalizeRole = (role: string) => {
  const upper = role.trim().toUpperCase();
  return upper.startsWith("ROLE_") ? upper.slice(5) : upper;
};

export function useForumActor() {
  const { user, activeRole } = usePermissions();
  const token = getAuthStorageItem("token");

  return useMemo(() => {
    let userId: number | null = null;
    const roleSet = new Set<string>();

    if (token) {
      try {
        const decoded = jwtDecode<ForumJwtPayload>(token);
        if (decoded.uid !== undefined && decoded.uid !== null) {
          const parsed = Number(decoded.uid);
          if (!Number.isNaN(parsed)) {
            userId = parsed;
          }
        }
        if (Array.isArray(decoded.roles)) {
          decoded.roles.forEach((r) => roleSet.add(normalizeRole(r)));
        }
        if (typeof decoded.role === "string" && decoded.role.trim()) {
          roleSet.add(normalizeRole(decoded.role));
        }
      } catch {
        // Ignore malformed token; backend enforces auth.
      }
    }

    if (Array.isArray(user.roles)) {
      user.roles.forEach((r) => roleSet.add(normalizeRole(r)));
    }
    if (user.role) {
      roleSet.add(normalizeRole(user.role));
    }
    if (activeRole) {
      roleSet.add(normalizeRole(activeRole));
    }

    const roles = [...roleSet];
    const isAdmin = roleSet.has("ADMIN");
    const isInstructorOrAdmin = isAdmin || roleSet.has("INSTRUCTOR");

    return {
      userId,
      roles,
      isAdmin,
      isInstructorOrAdmin,
    };
  }, [token, user.role, user.roles, activeRole]);
}

