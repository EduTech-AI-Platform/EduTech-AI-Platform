export const ALL_AUDIT_MODULES = "__ALL__";

export interface AuditModuleContext {
  module: string;
  label: string;
}

export const DEFAULT_AUDIT_MODULES: string[] = [
  "USER",
  "USER_REPORT",
  "USER_IMPORT",
  "ROLE",
  "PERMISSION",
  "PERMISSION_MODULE",
  "DEPARTMENT",
  "LOCATION",
  "SKILL",
  "SKILL_CATEGORY",
  "LEVEL",
  "INSTRUCTOR",
  "TRAINEE",
  "PROFILE",
  "AUTH",
  "SESSION",
  "SECURITY",
  "SYSTEM",
  "MENU",
];

const MODULE_LABEL_OVERRIDES: Record<string, string> = {
  USER: "Users",
  USER_REPORT: "User Reports",
  USER_IMPORT: "User Import",
  ROLE: "Roles",
  PERMISSION: "Permissions",
  PERMISSION_MODULE: "Permission Modules",
  DEPARTMENT: "Departments",
  LOCATION: "Locations",
  SKILL: "Skills",
  SKILL_CATEGORY: "Skill Categories",
  LEVEL: "Levels",
  INSTRUCTOR: "Instructors",
  TRAINEE: "Trainees",
  PROFILE: "Profile",
  AUTH: "Authentication",
  SESSION: "Sessions",
  SECURITY: "Security",
  SYSTEM: "System Settings",
  MENU: "Navigation Menu",
};

/**
 * Ordered from most specific prefix to least specific so nested routes
 * (e.g. /users/import) resolve before parent routes (/users).
 */
const ROUTE_MODULE_RULES: Array<{ prefix: string; module: string; label: string }> = [
  { prefix: "/user-reports", module: "USER_REPORT", label: "User Reports" },
  { prefix: "/users/import", module: "USER_IMPORT", label: "User Import" },
  { prefix: "/user-role-assignments", module: "ROLE", label: "Roles" },
  { prefix: "/users", module: "USER", label: "Users" },
  { prefix: "/roles", module: "ROLE", label: "Roles" },
  { prefix: "/permission-modules", module: "PERMISSION_MODULE", label: "Permission Modules" },
  { prefix: "/permissions", module: "PERMISSION", label: "Permissions" },
  { prefix: "/department-users", module: "DEPARTMENT", label: "Departments" },
  { prefix: "/location-department", module: "DEPARTMENT", label: "Departments" },
  { prefix: "/departments", module: "DEPARTMENT", label: "Departments" },
  { prefix: "/locations", module: "LOCATION", label: "Locations" },
  { prefix: "/skill-categories", module: "SKILL_CATEGORY", label: "Skill Categories" },
  { prefix: "/skills", module: "SKILL", label: "Skills" },
  { prefix: "/levels", module: "LEVEL", label: "Levels" },
  { prefix: "/instructor-trainees", module: "INSTRUCTOR", label: "Instructors" },
  { prefix: "/my-trainees", module: "INSTRUCTOR", label: "Instructors" },
  { prefix: "/instructors", module: "INSTRUCTOR", label: "Instructors" },
  { prefix: "/trainees", module: "TRAINEE", label: "Trainees" },
  { prefix: "/profile", module: "PROFILE", label: "Profile" },
  { prefix: "/security-alerts", module: "SECURITY", label: "Security" },
  { prefix: "/security", module: "SECURITY", label: "Security" },
  { prefix: "/system-settings", module: "SYSTEM", label: "System Settings" },
  { prefix: "/navigation-groups", module: "MENU", label: "Navigation Menu" },
  { prefix: "/navigation-items", module: "MENU", label: "Navigation Menu" },
];

export function resolveAuditModuleForPath(pathname: string): AuditModuleContext | null {
  const normalized = (pathname || "/").toLowerCase().replace(/\/+$/, "") || "/";

  for (const rule of ROUTE_MODULE_RULES) {
    if (normalized === rule.prefix || normalized.startsWith(`${rule.prefix}/`)) {
      return { module: rule.module, label: rule.label };
    }
  }

  return null;
}

export function formatAuditModuleLabel(moduleCode: string): string {
  const normalized = (moduleCode || "").trim().toUpperCase();
  if (!normalized) return "System";
  if (MODULE_LABEL_OVERRIDES[normalized]) {
    return MODULE_LABEL_OVERRIDES[normalized];
  }
  return normalized
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(" ");
}
