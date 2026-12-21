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
  "/forum",
  "/forum/new",
]);

export function isDepartmentAdminPath(path?: string): boolean {
  return !!path && DEPARTMENT_ADMIN_PATHS.has(path);
}

export function isDepartmentAdminRoutePath(path: string): boolean {
  if (isDepartmentAdminPath(path) || path === "/profile" || path === "/forum/:id") return true;
  return /^\/users\/:[^/]+\/edit$/.test(path);
}
