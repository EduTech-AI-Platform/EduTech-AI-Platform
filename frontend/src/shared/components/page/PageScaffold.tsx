import { useId, type ReactNode } from "react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { cn } from "@/shared/lib/utils";
import { PageHeader, type PageHeaderProps } from "./PageHeader";

interface PageScaffoldProps extends Omit<PageHeaderProps, "titleId"> {
    children: ReactNode;
    pathName?: Record<string, string>;
    width?: "full" | "form" | "reading";
    fill?: boolean;
    className?: string;
    footer?: ReactNode;
}

/** Reuses the router-owned shell; it never creates a second sidebar or auth provider. */
export function PageScaffold({ children, pathName, width = "full", fill = false, className, footer, ...header }: PageScaffoldProps) {
    const titleId = useId();
    return (
        <MainLayout pathName={pathName}>
            <section aria-labelledby={titleId} className={cn("app-page", `app-page--${width}`, fill && "app-page--fill", className)}>
                <PageHeader {...header} titleId={titleId} />
                <div className="app-page__content">{children}</div>
                {footer}
            </section>
        </MainLayout>
    );
}
