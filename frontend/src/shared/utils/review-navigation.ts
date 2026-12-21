import { normalizeRole } from "@/shared/utils/rbac.utils";

type ReviewNavigationGroup = {
  id?: string | number;
  name: string;
  modules: {
    id: string | number;
    title: string;
    url: string;
    icon?: string;
    requiredPermissionCode?: string;
    displayOrder?: number;
  }[];
};

/** Navigation visibility only; API authorization remains enforced by the server. */
export function withReviewNavigation(groups: ReviewNavigationGroup[], activeRole: string | null): ReviewNavigationGroup[] {
  const role = normalizeRole(activeRole);
  const managementUrl = "/peer-reviews/assignments";
  const learnerUrl = "/peer-reviews/my-assignments";
  const visibleGroups = groups.map(group => ({
    ...group,
    modules: group.modules.filter(module =>
      (module.url !== managementUrl || role === "TEACHER") &&
      (module.url !== learnerUrl || role === "STUDENT"))
      .map(module => module.url === managementUrl ? { ...module, title: "Review management" }
        : module.url === learnerUrl ? { ...module, title: "Assigned reviews" } : module),
  }));
  if (role !== "TEACHER" && role !== "STUDENT") return visibleGroups;
  const url = role === "STUDENT" ? learnerUrl : managementUrl;
  if (visibleGroups.some(group => group.modules.some(module => module.url === url))) return visibleGroups;
  const reviewModule = {
    id: role === "STUDENT" ? "assigned-reviews" : "review-management",
    title: role === "STUDENT" ? "Assigned reviews" : "Review management",
    url,
    icon: "clipboard-check",
  };
  const assessmentGroup = visibleGroups.find(group => group.modules.some(module =>
    module.url === "/assessments" || module.url === "/assessment"));
  return assessmentGroup
    ? visibleGroups.map(group => group === assessmentGroup ? { ...group, modules: [...group.modules, reviewModule] } : group)
    : [...visibleGroups, { id: "review-management", name: "Assessment Management", modules: [reviewModule] }];
}
