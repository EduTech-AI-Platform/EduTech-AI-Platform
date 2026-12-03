import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, useSidebar } from "@/shared/components/ui/sidebar";

import { NavMain } from "@/shared/components/layout/NavMain";

import { TooltipWrapper } from "@/shared/components/datatable/common/TooltipWrapper";
import { Button } from "@/shared/components/ui/button";
import { LogOutIcon } from "lucide-react";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useActiveModuleGroups } from "@/shared/hooks/useSidebarMenus";
import { iconMap } from "@/shared/components/datatable/iconMap";
import { withReviewNavigation } from "@/shared/utils/review-navigation";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { isDevAuthBypassEnabled } from "@/shared/auth/dev-auth";

const HIDDEN_SIDEBAR_PATHS = new Set([
    "/topic-chapter",
    "/topic-chapters",
    "/topic-session",
    "/topic-sessions",
    "/topic-activities",
    "/topic-activity",
    "/topic-assessments",
    "/topic-assessment",
    "/calendars",
    "/calendar",
    "/students/calendars",
    "/class-activities",
    "/class-activity",
    "/training-rooms",
    "/training-room",
]);

const HIDDEN_SIDEBAR_TITLES = new Set([
    "topic chapter",
    "topic chapters",
    "topic session",
    "topic sessions",
    "session",
    "sessions",
    "topic activity",
    "topic activities",
    "topic assessment",
    "topic assessments",
    "calendar",
    "calendars",
    "class activity",
    "class activities",
    "training room",
    "training rooms",
]);

export function isHiddenSidebarModule(module: { url?: string; title?: string; name?: string }): boolean {
    const rawUrl = (module.url || "").trim();
    const normalizedUrl = rawUrl.replace(/\/+$/, "").toLowerCase();
    const title = (module.title || module.name || "").trim().toLowerCase();

    if (HIDDEN_SIDEBAR_PATHS.has(normalizedUrl) || HIDDEN_SIDEBAR_PATHS.has(rawUrl.toLowerCase())) {
        return true;
    }
    if (HIDDEN_SIDEBAR_TITLES.has(title)) {
        return true;
    }
    return false;
}

export function SidebarMenu() {
    const location = useLocation();
    const contentRef = useRef<HTMLDivElement>(null);
    const navigate = useNavigate();
    const { toggleSidebar, state } = useSidebar();
    const { data: moduleGroups = [] } = useActiveModuleGroups();
    const { activeRole } = usePermissions();

    const navGroups = useMemo(() => {
        const resolveIcon = (iconName?: string) => {
            const key: keyof typeof iconMap =
                iconName && iconName in iconMap ? (iconName as keyof typeof iconMap) : "menu";

            return iconMap[key];
        };

        const catalogGroup = {
            id: "question-management",
            name: "Question Management",
            modules: [
                { id: "tag-groups", title: "Tag Groups", url: "/question-tag-groups", icon: "folder-tree" },
                { id: "tags", title: "Tags", url: "/question-tags", icon: "tags" },
                { id: "question-sets", title: "Question Banks", url: "/question-banks", icon: "book-open" },
                { id: "coding-problems", title: "Coding Problems", url: "/coding-problems", icon: "code" },
            ],
        };
        const canManageQuestionTags = activeRole?.toUpperCase() === "ADMIN";
        const normalizedRole = (activeRole ?? "").toUpperCase();
        const canAuthorOnlineCourses =
            isDevAuthBypassEnabled ||
            (normalizedRole !== "TRAINEE" && normalizedRole !== "STUDENT");
        const existingUrls = new Set(moduleGroups.flatMap((group) => group.modules.map((module) => module.url)));
        const missingCatalogModules = catalogGroup.modules.filter((module) => !existingUrls.has(module.url));
        const withAdminCatalog = activeRole?.toUpperCase() === "ADMIN" && missingCatalogModules.length
            ? [...moduleGroups, { ...catalogGroup, modules: missingCatalogModules }]
            : moduleGroups;

        const onlineStudioModules = [
            { id: "manage-courses", title: "Manage Courses", url: "/manage-courses", icon: "graduation-cap" },
            { id: "ai-video-studio", title: "AI Video & Voice Studio", url: "/ai-video-studio", icon: "mic" },
        ].filter((module) => !existingUrls.has(module.url));
        const onlineStudioGroup = {
            id: "online-learning",
            name: "Online Learning",
            modules: onlineStudioModules,
        };
        const visibleGroups =
            canAuthorOnlineCourses && onlineStudioModules.length > 0
                ? [...withAdminCatalog, onlineStudioGroup]
                : withAdminCatalog;

        const groupsWithReviews = withReviewNavigation(visibleGroups, activeRole);

        return groupsWithReviews
            .map((group) => ({
                id: group.id ?? group.name ?? "group",
                name: group.name ?? "Menu",
                items: group.modules
                    .filter((module) => !!module.url)
                    .filter((module) => canManageQuestionTags || !["/question-tag-groups", "/question-tags"].includes(module.url ?? ""))
                    .filter((module) => !isHiddenSidebarModule(module))
                    .map((module) => ({
                        title: module.title ?? "Untitled",
                        url: module.url ?? "#",
                        icon: resolveIcon(module.icon),
                    })),
            }))
            .filter((group) => group.items.length > 0);
    }, [activeRole, moduleGroups]);

    // Longest match keeps /users/import attached to Users without selecting /users-extra.
    const activeUrl = navGroups.flatMap(group => group.items)
        .map(item => item.url)
        .filter(url => location.pathname === url || location.pathname.startsWith(`${url}/`))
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
                        <NavMain key={group.id} title={group.name} items={group.items} activeUrl={group.items.some(item => item.url === activeUrl) ? activeUrl : undefined} sidebarState={state} />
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
