import { useContext, useLayoutEffect, useMemo, useRef } from "react";
import { useLocation } from "react-router-dom";
import { LayoutTitlesContext, type LayoutBreadcrumb, type LayoutPageOptions } from "./layout-context";
import {SidebarInset, SidebarProvider, SidebarTrigger} from "@/shared/components/ui/sidebar";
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

function WorkspaceHeader({ pathName, breadcrumbs }: Partial<Pick<LayoutPageOptions, "pathName" | "breadcrumbs">>) {
    const { pathname } = useLocation();
    const interviewPage = /^\/(?:ai-interviews|interviews|interview-(?:templates|questions|settings))(?:\/|$)/.test(pathname);
    return (
        <header className={interviewPage ? "flex min-h-16 shrink-0 items-center py-2" : "flex min-h-16 shrink-0 items-center"}>
            <div className={interviewPage ? "flex w-full flex-wrap items-center justify-between gap-2 px-4 max-sm:flex-col-reverse max-sm:items-stretch" : "flex w-full flex-wrap items-center gap-y-1 px-2 py-1 md:flex-nowrap md:gap-2 md:px-4 md:py-0"}>
                <div className="flex min-w-0 basis-full items-center gap-1.5 md:flex-1 md:basis-auto">
                    <SidebarTrigger className="size-11 shrink-0 md:hidden" aria-label="Open navigation menu" title="Open navigation menu" />
                    <div className="min-w-0 flex-1 overflow-hidden">
                        <DynamicBreadcrumbs pathTitles={pathName} items={breadcrumbs} compactHome />
                    </div>
                </div>
                <div className="flex basis-full justify-end md:basis-auto">
                    <HeaderRight />
                </div>
            </div>
        </header>
    );
}

export function MainLayoutFrame({
                               children,
                               pathName,
                               breadcrumbs,
                               footer,
                           }: {
    children: React.ReactNode;
    pathName?: Record<string, string>;
    breadcrumbs?: LayoutBreadcrumb[];
    footer?: React.ReactNode;
}) {
    const { activeRole, hasPermission } = usePermissions();
    const isStudentView = getHomePathByRole(activeRole, hasPermission) === "/student";

    if (isStudentView) {
        return (
            <div className="flex h-screen max-h-[calc(100vh-18px)] flex-col overflow-hidden">
                <StudentNavbar />

                <header className="flex h-14 shrink-0 items-center border-b px-6">
                    <DynamicBreadcrumbs pathTitles={pathName} items={breadcrumbs} variant="student" />
                </header>

                <MainContent className="flex flex-1 min-h-0 flex-col overflow-y-auto px-6 pb-6 pt-4 ">
                    {children}
                    {footer}
                </MainContent>
                {footer && <footer className="shrink-0 border-t bg-background px-6 py-3">{footer}</footer>}
            </div>
        );
    }

    return (
        <SidebarProvider>
            <SidebarMenu />
            <SidebarInset className="h-screen flex flex-col overflow-hidden max-h-[calc(100vh-18px)]">
                <WorkspaceHeader pathName={pathName} breadcrumbs={breadcrumbs} />

                <MainContent className="flex-1 overflow-y-auto min-h-0 flex flex-col px-6 pb-6 pt-6">
                    {children}
                    {footer}
                </MainContent>
                {footer && <footer className="shrink-0 border-t bg-background px-6 py-3">{footer}</footer>}
            </SidebarInset>
        </SidebarProvider>
    );
}

/** Existing pages keep their content API; the router owns the persistent chrome. */
export function MainLayout({ children, pathName, breadcrumbs, footer }: Partial<LayoutPageOptions> & { children: React.ReactNode }) {
    const setTitles = useContext(LayoutTitlesContext);
    const optionsKey = JSON.stringify({ pathName: pathName ?? {}, breadcrumbs });
    const options = useMemo<LayoutPageOptions>(() => ({
        ...JSON.parse(optionsKey) as Pick<LayoutPageOptions, "pathName" | "breadcrumbs">,
        footer,
    }), [footer, optionsKey]);
    useLayoutEffect(() => {
        if (!setTitles) return;
        setTitles(options);
        return () => setTitles({ pathName: {} });
    }, [options, setTitles]);
    return setTitles ? <>{children}</> : <MainLayoutFrame {...options}>{children}</MainLayoutFrame>;
}
