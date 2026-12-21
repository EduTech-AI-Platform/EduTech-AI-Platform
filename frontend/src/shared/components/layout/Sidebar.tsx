import { canManagePolicyRules } from "@/features/testmanagement/utils/policy-context.utils";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, useSidebar } from "@/shared/components/ui/sidebar";

import { NavMain, type NavItem } from "@/shared/components/layout/NavMain";

import { TooltipWrapper } from "@/shared/components/datatable/common/TooltipWrapper";
import { Button } from "@/shared/components/ui/button";
import { LogOutIcon } from "lucide-react";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useActiveModuleGroups } from "@/shared/hooks/useSidebarMenus";
import { iconMap } from "@/shared/components/datatable/iconMap";
import { withReviewNavigation } from "@/shared/utils/review-navigation";
import { isHiddenSidebarModule } from "@/shared/utils/sidebar.utils";
import { isDepartmentAdminPath } from "@/shared/utils/admin-workspace.utils";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { ADMIN_ROLE, normalizeRole } from "@/shared/utils/rbac.utils";
import { isDevAuthBypassEnabled } from "@/shared/auth/dev-auth";

export function SidebarMenu() {
    const location = useLocation();
    const contentRef = useRef<HTMLDivElement>(null);
    const navigate = useNavigate();
    const { toggleSidebar, state } = useSidebar();
    const { data: moduleGroups = [] } = useActiveModuleGroups();
    const { activeRole, access, hasPermission, hasGlobalPermission } = usePermissions();
    const canManageCatalog = canManagePolicyRules(access, hasGlobalPermission);
    const canReadAssessments = hasPermission("ASSESSMENT_READ");
    const canReadInterviews = hasPermission("INTERVIEW_READ");
    const canReadQuestionBanks = hasPermission("QUESTION_BANK_READ");
    const canReadQuestions = hasPermission("QUESTION_READ");
    const canUpdateAssessments = hasPermission("ASSESSMENT_UPDATE");

    const permissionCodes = [
        "ASSESSMENT_READ",
        "ASSESSMENT_UPDATE",
        "INTERVIEW_READ",
        "QUESTION_BANK_READ",
        "QUESTION_READ",
        "QUESTION_TAG_GROUP_READ",
        "QUESTION_TAG_READ",
        ...moduleGroups.flatMap((group) =>
            group.modules
                .map((module) => module.requiredPermissionCode)
                .filter((code): code is string => Boolean(code)),
        ),
    ];
    const grantedCodesKey = Array.from(new Set(permissionCodes))
        .sort()
        .filter((code) => hasPermission(code))
        .join("|");

    const navGroups = useMemo(() => {
        const grantedPermissions = new Set(grantedCodesKey ? grantedCodesKey.split("|") : []);
        const resolveIcon = (iconName?: string) => {
            const key: keyof typeof iconMap =
                iconName && iconName in iconMap ? (iconName as keyof typeof iconMap) : "menu";
            return iconMap[key];
        };

        const routePermissions: Record<string, string> = {
            "/assessment-dashboard": "ASSESSMENT_READ",
            "/exam-policies": "ASSESSMENT_READ",
            "/monitoring-configs": "ASSESSMENT_UPDATE",
            "/live-monitoring": "ASSESSMENT_UPDATE",
            "/question-tag-groups": "QUESTION_TAG_GROUP_READ",
            "/question-tags": "QUESTION_TAG_READ",
            "/question-banks": "QUESTION_BANK_READ",
            "/essay-question-banks": "QUESTION_BANK_READ",
            "/coding-problems": "QUESTION_BANK_READ",
            "/question-rubrics": "QUESTION_READ",
        };
        const catalogGroup = {
            id: "question-management",
            name: "Question Management",
            modules: [
                { id: "tag-groups", title: "Tag Groups", url: "/question-tag-groups", icon: "folder-tree", requiredPermissionCode: "QUESTION_TAG_GROUP_READ" },
                { id: "tags", title: "Tags", url: "/question-tags", icon: "tags", requiredPermissionCode: "QUESTION_TAG_READ" },
                { id: "question-sets", title: "Question Banks", url: "/question-banks", icon: "book-open", requiredPermissionCode: "QUESTION_BANK_READ" },
                { id: "coding-problems", title: "Coding Problems", url: "/coding-problems", icon: "code", requiredPermissionCode: "QUESTION_BANK_READ" },
            ],
        };
        const canManageQuestionTags = activeRole?.toUpperCase() === "ADMIN";
        const normalizedRole = (activeRole ?? "").toUpperCase();
        const canAuthorOnlineCourses =
            isDevAuthBypassEnabled ||
            (normalizedRole !== "TRAINEE" && normalizedRole !== "STUDENT");
        const existingUrls = new Set(moduleGroups.flatMap((group) => group.modules.map((module) => module.url)));
        const missingCatalogModules = catalogGroup.modules.filter((module) => !existingUrls.has(module.url));
        const withAdminPayment =
            activeRole?.toUpperCase() === "ADMIN" && !existingUrls.has("/payments")
                ? [
                      ...moduleGroups,
                      {
                          id: "payment-administration",
                          name: "Payment Management",
                          modules: [
                              {
                                  id: "payment-history",
                                  title: "Payment History",
                                  url: "/payments",
                                  icon: "credit-card",
                              },
                          ],
                      },
                  ]
                : moduleGroups;
        const canSeeCatalog = activeRole?.toUpperCase() === "ADMIN" || canReadQuestionBanks;
        const withAdminCatalog = canSeeCatalog && missingCatalogModules.length
            ? [...withAdminPayment, { ...catalogGroup, modules: missingCatalogModules }]
            : withAdminPayment;

        const onlineLearningModules = [
            { id: "online-courses", title: "Online Courses", url: "/courses", icon: "book-open" },
            { id: "forum-qa", title: "Forum Q&A", url: "/forum", icon: "message" },
            { id: "learning-assistant", title: "Learning Assistant", url: "/learning-assistant", icon: "message" },
            ...(activeRole?.toUpperCase() === "ADMIN"
                ? [{ id: "skill-mappings", title: "Skill Mappings", url: "/admin/skill-mappings", icon: "tags" }]
                : []),
            ...(canAuthorOnlineCourses
                ? [
                      { id: "manage-courses", title: "Manage Courses", url: "/manage-courses", icon: "graduation-cap" },
                      { id: "ai-slide-studio", title: "AI Slide Studio", url: "/ai-slide-studio", icon: "file" },
                      { id: "ai-video-studio", title: "AI Video Studio", url: "/ai-video-studio", icon: "mic" },
                  ]
                : []),
        ].filter((module) => !existingUrls.has(module.url));
        const onlineLearningGroup = {
            id: "online-learning",
            name: "Online Learning",
            modules: onlineLearningModules,
        };
        const visibleGroups =
            onlineLearningModules.length > 0
                ? [...withAdminCatalog, onlineLearningGroup]
                : withAdminCatalog;

        const groupsWithReviews = withReviewNavigation(visibleGroups, activeRole);

        const assessmentGroupNames = new Set(
            groupsWithReviews
                .filter((group) =>
                    group.name?.trim().toLowerCase() === "assessment management" ||
                    group.modules.some((module) => module.url === "/assessments"),
                )
                .map((group) => group.name ?? "Menu"),
        );

        const mappedGroups: { id: string; name: string; items: NavItem[] }[] = groupsWithReviews.map((group) => ({
            id: String(group.id ?? group.name ?? "group"),
            name: group.name ?? "Menu",
            items: group.modules
                .flatMap((module) => {
                    // The legacy menu points to /assessment, but only /assessment/:id is routed.
                    // Keep the /assessments list entry and suppress this broken duplicate.
                    if (["/exam-policies", "/quiz-policies", "/interview-policies", "/policy-settings/rules"].includes(module.url ?? "")) return [];
                    if (module.url === "/assessment") return [];
                    // A second "Assessments" row with another address is a stale duplicate of the routed list.
                    if (module.title?.trim().toLowerCase() === "assessments" && module.url !== "/assessments"
                        && existingUrls.has("/assessments")) return [];
                    // These routes are rendered together under the Monitoring submenu below,
                    // whether they came from the menu API or were added by this frontend.
                    if (["/monitoring-configs", "/live-monitoring"].includes(module.url ?? "")) return [];
                    if (module.url === "/assessments") {
                        return [
            ...(!existingUrls.has("/assessment-dashboard") && canReadAssessments
                ? [{ ...module, id: "assessment-dashboard", title: "Assessment Dashboard", url: "/assessment-dashboard", icon: "dashboard", requiredPermissionCode: "ASSESSMENT_READ" }]
                                : []),
                            module,
                        ];
                    }
                    if (module.url === "/question-banks" && canReadQuestionBanks && !existingUrls.has("/essay-question-banks")) {
                        return [module, { ...module, id: "essay-question-banks", title: "Essay Question Banks", url: "/essay-question-banks", icon: "book-open", requiredPermissionCode: "QUESTION_BANK_READ" }];
                    }
                    if (module.url === "/coding-problems" && !existingUrls.has("/question-rubrics")) {
                        return [
                            module,
                            { ...module, id: "question-rubrics", title: "Questions", url: "/question-rubrics", icon: "book-open", requiredPermissionCode: "QUESTION_READ" },
                            ...(canReadAssessments && !existingUrls.has("/rubrics")
                                ? [{ ...module, id: "rubrics", title: "Rubrics", url: "/rubrics", icon: "file-text", requiredPermissionCode: "ASSESSMENT_READ" }]
                                : []),
                        ];
                    }
                    return [module];
                })
                .filter((module) => Boolean(module.url))
                .filter((module) => access?.adminWorkspace !== "DEPARTMENT" || isDepartmentAdminPath(module.url))
                .filter((module) => {
                    const permission = module.requiredPermissionCode ?? routePermissions[module.url ?? ""];
                    return !permission || grantedPermissions.has(permission);
                })
                .filter((module) => canManageQuestionTags || !["/question-tag-groups", "/question-tags"].includes(module.url ?? ""))
                .filter((module) => canReadQuestions || module.url !== "/interview-questions")
                .filter((module) => normalizeRole(activeRole) === ADMIN_ROLE || module.url !== "/ai-keys")
                .filter((module) => !isHiddenSidebarModule(module))
                .map((module) => ({
                    title: module.title ?? "Untitled",
                    url: module.url ?? "#",
                    icon: resolveIcon(module.icon),
                })),
        }));

        const assessmentGroupIndex = mappedGroups.findIndex((group) => assessmentGroupNames.has(group.name));
        const navGroups = mappedGroups.map((group, index) => ({
            ...group,
            items: index === assessmentGroupIndex
                ? [
                    ...group.items,
                    ...(access?.adminWorkspace !== "DEPARTMENT" && canUpdateAssessments ? [{
                        title: "Monitoring",
                        icon: resolveIcon("monitor"),
                        children: [
                            { title: "Anti-Cheat Setup", url: "/monitoring-configs", icon: resolveIcon("shield") },
                            { title: "Live Monitoring", url: "/live-monitoring", icon: resolveIcon("activity") },
                        ],
                    }] : []),
                ]
                : group.items,
        }));

        const interviewGroup = navGroups.find(group => !assessmentGroupNames.has(group.name)
            && group.items.some(item => "url" in item && item.url === "/interviews"));
        const links = [
            ["Interview Dashboard", "/interview-dashboard", "dashboard", canReadInterviews],
            ["Interviews", "/interviews", "calendar", canReadInterviews],
            ["Templates", "/interview-templates", "file-text", canReadInterviews],
            ["Course Audit", "/audit-course", "book-open", canReadQuestions],
            ["Interview Question Sets", "/interview-questions", "book-open", canReadQuestions],
            ["Interview rubrics", "/rubrics?kind=INTERVIEW", "file-text", canReadInterviews && canReadAssessments],
            ["Recording policies", "/interview-policies", "shield", canReadInterviews && canReadAssessments],
            ["Pending reviews", "/interviews/review", "clipboard-check", canReadInterviews],
            ["Interview Reports", "/interview-reports", "bar-chart", canReadInterviews],
            ["Settings", "/interview-settings", "settings", canReadInterviews],
        ] as const;
        const urls = new Set<string>(links.map(([, url]) => url));
        for (const group of navGroups) {
            group.items = group.items.filter(item => !("url" in item) || !urls.has(item.url ?? ""));
        }
        const items = links.filter(([, , , allowed]) => allowed)
            .map(([title, url, icon]) => ({ title, url, icon: resolveIcon(icon) }));
        if (interviewGroup) interviewGroup.items.push(...items);
        else if (items.length) navGroups.push({ id: "interviews", name: "Interview Management", items });
        if (canReadAssessments) navGroups.push({
            id: "policy-management",
            name: "Policy Management",
            items: [
                { title: "Assessment Policies", url: "/quiz-policies", icon: resolveIcon("file-text") },
                ...(!canReadInterviews ? [{ title: "Interview Policies", url: "/interview-policies", icon: resolveIcon("file-text") }] : []),
                ...(canManageCatalog ? [{ title: "Policy Rule Settings", url: "/policy-settings/rules", icon: resolveIcon("settings") }] : []),
            ],
        });
        return navGroups.filter((group) => group.items.length > 0);
    }, [activeRole, access?.adminWorkspace, canManageCatalog, canReadAssessments, canReadInterviews, canReadQuestionBanks, canReadQuestions, canUpdateAssessments, grantedCodesKey, moduleGroups]);

    // Longest match keeps /users/import attached to Users without selecting /users-extra.
    const area = location.pathname.split("/")[1];
    const activePath = ["exam-policies", "rubrics"].includes(area) && new URLSearchParams(location.search).get("kind") === "INTERVIEW"
        ? `/${area}?kind=INTERVIEW`
        : /^\/interviews\/[^/]+\/report$/.test(location.pathname) ? "/interview-reports" : location.pathname.replace(/^\/ai-interviews(?:\/.*)?$/, "/interviews");
    const activeUrl = navGroups.flatMap(group => group.items)
        .flatMap(item => [item.url, ...(item.children?.map((child) => child.url) ?? [])])
        .filter((url): url is string => Boolean(url))
        .filter(url => activePath === url || activePath.startsWith(`${url}/`))
        .sort((left, right) => right.length - left.length)[0];

    useLayoutEffect(() => {
        const content = contentRef.current;
        const target = content?.querySelector<HTMLElement>('a[aria-current="page"]');
        if (!content || !target || state !== "expanded") return;
        const viewport = content.getBoundingClientRect();
        const item = target.getBoundingClientRect();
        // Move only this scroll container, and only if the selected item is out of view.
        if (item.top < viewport.top) content.scrollTop += item.top - viewport.top;
        else if (item.bottom > viewport.bottom) content.scrollTop += item.bottom - viewport.bottom;
    }, [activeUrl, state]);

    return (
        <Sidebar variant="inset" collapsible="icon">
            {/* Header */}
            <SidebarHeader className="py-3 px-0">
                <Button
                    type="button"
                    variant="ghost"
                    onClick={toggleSidebar}
                    className="
            flex h-auto w-full min-w-0 items-center justify-start gap-3
            group-data-[collapsible=icon]:justify-center
            group-data-[collapsible=icon]:px-0
          "
                >
                    <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-blue-800 text-sm font-semibold text-white">
                        RB
                    </div>

                    {state === "expanded" && (
                        <span className="text-lg font-bold text-blue-800 truncate">FAMS S26</span>
                    )}
                </Button>
            </SidebarHeader>

            {/* Content */}
            <SidebarContent ref={contentRef}>
                {navGroups.map((group) =>
                    group ? (
                        <NavMain key={group.id} title={group.name} items={group.items} activeUrl={group.items.some(item => item.url === activeUrl || item.children?.some((child) => child.url === activeUrl)) ? activeUrl : undefined} sidebarState={state} />
                    ) : null,
                )}
            </SidebarContent>

            {/* Footer */}
            <SidebarFooter className="p-4 text-xs flex flex-row items-center gap-2 text-muted-foreground group-data-[collapsible=icon]:justify-center">
                {state === "expanded" && <span className="flex-1 truncate">FAMS S26 v1.0</span>}

                <TooltipWrapper content="Logout">
                    <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => navigate("/logout")}
                    >
                        <LogOutIcon className="size-4" />
                    </Button>
                </TooltipWrapper>
            </SidebarFooter>
        </Sidebar>
    );
}
