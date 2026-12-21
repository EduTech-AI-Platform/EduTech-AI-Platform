import { useId, type ReactNode } from "react";
import "./page.css";

export interface PageHeaderProps {
    title: string;
    description?: ReactNode;
    leading?: ReactNode;
    badge?: ReactNode;
    meta?: ReactNode;
    actions?: ReactNode;
    primaryAction?: ReactNode;
    titleId?: string;
}

/** Presentation only: callers retain ownership of navigation, permission gates and mutations. */
export function PageHeader({ title, description, leading, badge, meta, actions, primaryAction, titleId }: PageHeaderProps) {
    const generatedId = useId();
    return (
        <header className="app-page-header">
            <div className="app-page-header__identity">
                {leading ? <div className="app-page-header__leading">{leading}</div> : null}
                <div className="app-page-header__copy">
                    <div className="app-page-header__title-row">
                        <h1 id={titleId ?? generatedId} className="app-page-header__title">{title}</h1>
                        {badge}
                    </div>
                    {description ? <p className="app-page-header__description">{description}</p> : null}
                    {meta ? <div className="app-page-header__meta">{meta}</div> : null}
                </div>
            </div>
            {actions || primaryAction ? (
                <div className="app-page-header__actions" role="group" aria-label={`${title} actions`}>
                    {actions}{primaryAction}
                </div>
            ) : null}
        </header>
    );
}
