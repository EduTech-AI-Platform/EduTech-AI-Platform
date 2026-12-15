export const DEPARTMENT_ADMIN_PATHS = new Set([
  "/department-dashboard",
  "/users",
  "/users/create",
  "/users/import",
  "/department-users",
  "/location-department",
  "/departments",
  "/locations",
  "/user-reports",
  "/reference-catalogs",
  "/skills",
  "/skill-categories",
  "/user-levels",
  "/user-role-assignments",
  "/cv-scan",
]);

export function isDepartmentAdminPath(path?: string): boolean {
  return !!path && DEPARTMENT_ADMIN_PATHS.has(path);
}

export function isDepartmentAdminRoutePath(path: string): boolean {
  if (isDepartmentAdminPath(path) || path === "/profile") return true;
  return /^\/users\/:[^/]+\/edit$/.test(path);
}
