import { useContext, useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { LayoutTitlesContext } from "./layout-context";
import { SidebarInset, SidebarProvider } from "@/shared/components/ui/sidebar";
import HeaderRight from "@/shared/components/layout/HeaderRight";
import { SidebarMenu } from "@/shared/components/layout/Sidebar.tsx";
import DynamicBreadcrumbs from "@/shared/components/layout/DynamicBreadcrumbs.tsx";
import { StudentNavbar } from "@/shared/components/layout/StudentNavbar";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { getHomePathByRole } from "@/shared/utils/rbac.utils";

function MainContent({ children, className }: { children: React.ReactNode; className: string }) {
    const { pathname } = useLocation();
    const contentRef = useRef<HTMLElement>(null);
    useLayoutEffect(() => {
        if (contentRef.current) contentRef.current.scrollTop = 0;
    }, [pathname]);
    return <main ref={contentRef} className={className}>{children}</main>;
}

export function MainLayoutFrame({
                               children,
                               pathName,
                               footer,
                           }: {
    children: React.ReactNode;
    pathName?: Record<string, string>;
    footer?: React.ReactNode;
}) {
    const { activeRole, hasPermission } = usePermissions();
    const isStudentView = getHomePathByRole(activeRole, hasPermission) === "/student";

    if (isStudentView) {
        return (
            <div className="flex h-screen max-h-[calc(100vh-18px)] flex-col overflow-hidden">
                <StudentNavbar />

                <header className="flex h-14 shrink-0 items-center border-b px-6">
                    <DynamicBreadcrumbs pathTitles={pathName} variant="student" />
                </header>

                <MainContent className="flex flex-1 min-h-0 flex-col overflow-y-auto px-6 pb-6 pt-4 ">
                    {children}
                    {footer}
                </MainContent>
            </div>
        );
    }

    return (
        <SidebarProvider>
            <SidebarMenu />
            <SidebarInset className="h-screen flex flex-col overflow-hidden max-h-[calc(100vh-18px)]">
                <header className="flex h-16 shrink-0 items-center gap-2">
                    <div className="flex items-center gap-2 px-4 w-full justify-between">
                        <div className="flex items-center gap-2">
                            <DynamicBreadcrumbs pathTitles={pathName} />
                        </div>
                        <HeaderRight />
                    </div>
                </header>

                <MainContent className="flex-1 overflow-y-auto min-h-0 flex flex-col px-6 pb-6 pt-6">
                    {children}
                    {footer}
                </MainContent>
            </SidebarInset>
        </SidebarProvider>
    );
}

/** Existing pages keep their content API; the router owns the persistent chrome. */
export function MainLayout({ children, pathName, footer }: { children: React.ReactNode; pathName?: Record<string, string>; footer?: React.ReactNode }) {
    const setTitles = useContext(LayoutTitlesContext);
    const titlesKey = JSON.stringify(pathName ?? {});
    useLayoutEffect(() => {
        if (!setTitles) return;
        setTitles(JSON.parse(titlesKey));
        return () => setTitles({});
    }, [setTitles, titlesKey]);
    return setTitles ? <>{children}{footer}</> : <MainLayoutFrame pathName={pathName} footer={footer}>{children}</MainLayoutFrame>;
}
