import HeaderRight from "@/shared/components/layout/HeaderRight";
import { TooltipWrapper } from "@/shared/components/datatable/common/TooltipWrapper";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { useActiveModuleGroups } from "@/shared/hooks/useSidebarMenus";
import { withReviewNavigation } from "@/shared/utils/review-navigation";
import { cn } from "@/shared/lib/utils";
import { iconMap } from "@/shared/components/datatable/iconMap";
import { getHomePathByRole } from "@/shared/utils/rbac.utils";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { BookOpen, ChevronDown, ClipboardCheck, Compass, LogOutIcon, Menu, MessageCircle, Sparkles } from "lucide-react";
import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";

const normalizePath = (path?: string) => {
  const trimmed = (path || "/").replace(/\/+$/, "");
  return trimmed || "/";
};

const HIDDEN_STUDENT_PATHS = new Set(["/assessments", "/assessment", "/assessment-categories"]);
const MY_ASSESSMENTS_PATH = "/my-assessments";
const ASSESSMENT_TAKE_PERMISSION = "ASSESSMENT_TAKE";

export function StudentNavbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { activeRole, hasPermission } = usePermissions();
  const { data: moduleGroups = [] } = useActiveModuleGroups();
  const pathname = normalizePath(location.pathname);
  const canTakeAssessments = hasPermission(ASSESSMENT_TAKE_PERMISSION);
  const isMyAssessmentsActive = pathname === MY_ASSESSMENTS_PATH;

  const navGroups = useMemo(() => {
    const resolveIcon = (iconName?: string) => {
      const key: keyof typeof iconMap =
        iconName && iconName in iconMap ? (iconName as keyof typeof iconMap) : "menu";

      return iconMap[key];
    };

    return withReviewNavigation(moduleGroups, activeRole)
      .map((group) => ({
        id: group.id ?? group.name ?? "group",
        name: group.name ?? "Menu",
        items: group.modules
          .filter((module) => !!module.url && !HIDDEN_STUDENT_PATHS.has(normalizePath(module.url)))
          .map((module) => ({
            id: module.id ?? `${group.id ?? group.name}-module`,
            title: module.title ?? "Untitled",
            url: module.url ?? "#",
            icon: resolveIcon(module.icon),
            isActive:
              !!module.url &&
              (pathname === normalizePath(module.url) || pathname.startsWith(`${normalizePath(module.url)}/`)),
          })),
      }))
      .filter((group) => group.items.length > 0);

  }, [activeRole, moduleGroups, pathname]);

  const hasMenuItems = navGroups.length > 0;

  const handleLogout = () => navigate("/logout");

  return (
    <header className="bg-sidebar text-sidebar-foreground border-b border-sidebar-border">
      <div className="flex h-16 items-center gap-3 px-4">
        <Button
          type="button"
          variant="ghost"
          onClick={() => navigate(getHomePathByRole(activeRole, hasPermission))}
          className="flex h-auto min-w-0 items-center justify-start gap-3 px-0 hover:bg-transparent"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-blue-700 text-sm font-semibold text-white">
            ET
          </div>
          <span className="truncate text-lg font-bold text-blue-700">EduTech Learning</span>
        </Button>

        <div className="hidden min-w-0 flex-1 items-center gap-2 lg:flex">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => navigate("/student")}
            className={cn(
              "h-9 rounded-[10px] border border-transparent px-3 text-sm",
              "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              pathname === "/student" && "border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100",
            )}
          >
            <BookOpen className="h-4 w-4" />
            <span>My Learning</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => navigate("/courses")}
            className={cn(
              "h-9 rounded-[10px] border border-transparent px-3 text-sm",
              "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              (pathname === "/courses" || pathname.startsWith("/courses/")) &&
                "border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100",
            )}
          >
            <Compass className="h-4 w-4" />
            <span>Explore Courses</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => navigate("/forum")}
            className={cn(
              "h-9 rounded-[10px] border border-transparent px-3 text-sm",
              "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              (pathname === "/forum" || pathname.startsWith("/forum/")) &&
                "border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100",
            )}
          >
            <MessageCircle className="h-4 w-4" />
            <span>Forum Q&amp;A</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => navigate("/learning-assistant")}
            className={cn(
              "h-9 rounded-[10px] border border-transparent px-3 text-sm",
              "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              pathname === "/learning-assistant" &&
                "border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100",
            )}
          >
            <Sparkles className="h-4 w-4" />
            <span>Learning Assistant</span>
          </Button>
          {canTakeAssessments && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => navigate(MY_ASSESSMENTS_PATH)}
              className={cn(
                "h-9 rounded-[10px] border border-transparent px-3 text-sm",
                "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                isMyAssessmentsActive && "border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100",
              )}
            >
              <ClipboardCheck className="h-4 w-4" />
              <span>My Assessments</span>
            </Button>
          )}

          {hasMenuItems ? (
            navGroups.map((group) => {
              const groupHasActive = group.items.some((item) => item.isActive);

              return (
                <DropdownMenu key={group.id}>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className={cn(
                        "h-9 rounded-[10px] border border-transparent px-3 text-sm",
                        "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                        groupHasActive && "border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100",
                      )}
                    >
                      <span className="max-w-[180px] truncate">{group.name}</span>
                      <ChevronDown className="h-4 w-4 opacity-70" />
                    </Button>
                  </DropdownMenuTrigger>

                  <DropdownMenuContent align="start" className="min-w-64">
                    <DropdownMenuLabel className="text-[11px] uppercase tracking-wide text-muted-foreground">
                      {group.name}
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />

                    {group.items.map((item) => (
                      <DropdownMenuItem
                        key={`${group.id}-${item.id}-${item.url}`}
                        onClick={() => navigate(item.url)}
                        className={cn(
                          "gap-2",
                          item.isActive && "bg-blue-50 text-blue-800 focus:bg-blue-100 focus:text-blue-800",
                        )}
                      >
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            })
          ) : (
            <span className="text-sm text-muted-foreground">No menu items available</span>
          )}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="lg:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="size-4" />
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuLabel className="text-[11px] uppercase tracking-wide text-muted-foreground">
                Learning
              </DropdownMenuLabel>
              <DropdownMenuItem
                onClick={() => navigate("/student")}
                className={cn(
                  "gap-2",
                  pathname === "/student" && "bg-blue-50 text-blue-800 focus:bg-blue-100 focus:text-blue-800",
                )}
              >
                <BookOpen className="h-4 w-4" />
                <span>My Learning</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => navigate("/courses")}
                className={cn(
                  "gap-2",
                  (pathname === "/courses" || pathname.startsWith("/courses/")) &&
                    "bg-blue-50 text-blue-800 focus:bg-blue-100 focus:text-blue-800",
                )}
              >
                <Compass className="h-4 w-4" />
                <span>Explore Courses</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => navigate("/learning-assistant")}
                className={cn(
                  "gap-2",
                  pathname === "/learning-assistant" &&
                    "bg-blue-50 text-blue-800 focus:bg-blue-100 focus:text-blue-800",
                )}
              >
                <Sparkles className="h-4 w-4" />
                <span>Learning Assistant</span>
              </DropdownMenuItem>
              {canTakeAssessments && (
                <DropdownMenuItem
                  onClick={() => navigate(MY_ASSESSMENTS_PATH)}
                  className={cn(
                    "gap-2",
                    isMyAssessmentsActive && "bg-blue-50 text-blue-800 focus:bg-blue-100 focus:text-blue-800",
                  )}
                >
                  <ClipboardCheck className="h-4 w-4" />
                  <span>My Assessments</span>
                </DropdownMenuItem>
              )}
              {hasMenuItems && <DropdownMenuSeparator />}
              {hasMenuItems ? (
                navGroups.map((group, groupIndex) => (
                  <div key={`mobile-${group.id}`}>
                    <DropdownMenuLabel className="text-[11px] uppercase tracking-wide text-muted-foreground">
                      {group.name}
                    </DropdownMenuLabel>

                    {group.items.map((item) => (
                      <DropdownMenuItem
                        key={`mobile-${group.id}-${item.id}-${item.url}`}
                        onClick={() => navigate(item.url)}
                        className={cn(
                          "gap-2",
                          item.isActive && "bg-blue-50 text-blue-800 focus:bg-blue-100 focus:text-blue-800",
                        )}
                      >
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </DropdownMenuItem>
                    ))}

                    {groupIndex < navGroups.length - 1 && <DropdownMenuSeparator />}
                  </div>
                ))
              ) : (
                <DropdownMenuItem disabled>No menu items available</DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <HeaderRight />
          <TooltipWrapper content="Logout">
            <Button
              size="icon-sm"
              variant="ghost"
              className="text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              onClick={handleLogout}
            >
              <LogOutIcon className="size-4" />
            </Button>
          </TooltipWrapper>
        </div>
      </div>

    </header>
  );
}
