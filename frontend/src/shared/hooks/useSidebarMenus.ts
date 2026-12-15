import { useMemo } from "react";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { ADMIN_ROLE, normalizeRole } from "@/shared/utils/rbac.utils";
import type { AccessMenuGroupDTO } from "@/shared/types";

export type SidebarModule = AccessMenuGroupDTO["modules"][number] & { name?: string };
export type SidebarModuleGroup = Omit<AccessMenuGroupDTO, "modules"> & {
  modules: SidebarModule[];
};

const HIDDEN_LEGACY_PROFILE_PATHS = new Set(["/trainees", "/instructors"]);

export const devModuleGroups: SidebarModuleGroup[] = [
  {
    id: -1,
    name: "Overview",
    modules: [
      { id: -1, title: "Dashboard", url: "/dashboard", icon: "dashboard" },
    ],
  },
  {
    id: -2,
    name: "Test Management",
    modules: [
      { id: -2, title: "Assessments", url: "/assessments", icon: "clipboard-check" },
      { id: -3, title: "Assessment Categories", url: "/assessment-categories", icon: "folder" },
      { id: -4, title: "Student Scores", url: "/student-scores", icon: "bar-chart" },
      { id: -5, title: "Question Banks", url: "/question-banks", icon: "books" },
      { id: -6, title: "Question Tags", url: "/question-tags", icon: "tags" },
      { id: -7, title: "Question Tag Groups", url: "/question-tag-groups", icon: "layers" },
    ],
  },
];

export function useActiveModuleGroups(enabled = true) {
  const accessQuery = useCurrentAccess(enabled);
  const { activeRole } = usePermissions();
  const isAdmin = normalizeRole(activeRole) === ADMIN_ROLE;
  const data = useMemo(() => (accessQuery.data?.menuGroups ?? []).map((group) => {
      const seenUrls = new Set<string>();
      const modules = group.modules
        .map((module) => {
          if (
            module.url === "/locations" ||
            module.url === "/departments" ||
            module.url === "/location-department"
          ) {
            return {
              ...module,
              title: "Locations",
              name: "Locations",
              url: "/location-department",
              icon: "building",
            };
          }
          if (module.url === "/department-users") {
            return {
              ...module,
              title: "Departments",
              name: "Departments",
              url: "/department-users",
              icon: "network",
            };
          }
          return { ...module, name: module.title };
        })
        .filter((module) => {
          if (!module.url) return false;
          if (HIDDEN_LEGACY_PROFILE_PATHS.has(module.url)) return false;
          if (seenUrls.has(module.url)) return false;
          seenUrls.add(module.url);
          return true;
        });

      // Ensure Course Dashboard and Enrollments appear under Course Management
      const isCourseGroup = (group.name || "").toLowerCase().includes("course");

      if (isCourseGroup) {
        const hasDashboard = modules.some(
          (m) => m.url === "/course-dashboard"
        );
        if (!hasDashboard) {
          modules.unshift({
            id: 9998,
            title: "Course Dashboard",
            name: "Course Dashboard",
            url: "/course-dashboard",
            icon: "dashboard",
          });
        }

        const hasEnrollment = modules.some(
          (m) => m.url === "/enrollment" || m.url === "/enrollments"
        );
        if (!hasEnrollment) {
          modules.push({
            id: 9999,
            title: "Enrollment",
            name: "Enrollment",
            url: "/enrollments",
            icon: "users",
          });
        }

        if (isAdmin && !modules.some((m) => m.url === "/course-categories")) {
          modules.push({
            id: 9996,
            title: "Course Categories",
            name: "Course Categories",
            url: "/course-categories",
            icon: "folder",
          });
        }
      }

      const isSystemGroup = (group.name || "").toLowerCase().includes("system");
      if (isSystemGroup) {
        const hasAiKeys = modules.some((m) => m.url === "/ai-keys");
        if (!hasAiKeys) {
          modules.push({
            id: 9997,
            title: "Gemini AI Keys",
            name: "Gemini AI Keys",
            url: "/ai-keys",
            icon: "key-round",
          });
        }
      }

      return {
        ...group,
        modules,
      };
    }), [accessQuery.data?.menuGroups, isAdmin]);
  return { ...accessQuery, data };
}
