import { createContext, type Dispatch, type ReactNode, type SetStateAction } from "react";

export type LayoutPathTitles = Record<string, string>;
export interface LayoutBreadcrumb {
    label: string;
    href: string;
}

export interface LayoutPageOptions {
    pathName: LayoutPathTitles;
    breadcrumbs?: LayoutBreadcrumb[];
    footer?: ReactNode;
}

export const LayoutTitlesContext = createContext<Dispatch<SetStateAction<LayoutPageOptions>> | null>(null);
