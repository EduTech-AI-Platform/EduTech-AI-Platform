import type { EntitySchema, FieldSchema } from "@/shared/types/common/datatable";
import type { ComponentType, ReactNode } from "react";
import type { PageResponse, Pagination, SortEntry } from "./pageable";

export type EntityActionPage = "create" | "edit" | "detail";

export interface EntityActionPageConfig {
    path: string;
    component: ComponentType<any>;
    requiredPermission?: string;
}

export type EntityActionPagesConfig = Partial<Record<EntityActionPage, EntityActionPageConfig>>;

export interface EntityCardRendererProps {
    row: any;
    index: number;
    idField: string;
    isSelected: boolean;
    showActions?: boolean;
    visibleFields: FieldSchema[];
    relationOptions: Record<string, any[]>;
    selectable?: boolean;
    showIndex?: boolean;
    onSelect: (id: any) => void;
    onRowClick?: (row: any) => void;
    renderRowActions?: (row: any) => ReactNode;
    onView: (row: any) => void;
    onEdit: (row: any) => void;
    onDelete: (row: any) => void;
    onBooleanToggle: (id: any, fieldName: string, newValue: boolean) => void;
    disableBooleanToggle?: boolean;
}

export interface EntityConfig {
    /** Compact pinned actions for dense lists. Existing entities keep the default layout. */
    rowActionsLayout?: "default" | "compact";
    formAppearance?: "default" | "management";
    /** Opt in to the shared management header; other modules keep their current presentation. */
    page?: { title: string; description?: string; actionsPlacement?: "header" | "toolbar" };
    name: string;
    path: string;
    api: any;
    auditUserApi?: { getPage: (pagination: Pagination) => Promise<PageResponse<unknown>> };
    schema: EntitySchema;
    voiceSearch?: boolean;
    actionPages?: EntityActionPagesConfig;
    extraHeaderActions?: ReactNode;
    extraRowActions?: (row: any) => ReactNode;
    renderDetailExtra?: (row: any, onClose?: () => void) => ReactNode;
    cardRenderer?: (props: EntityCardRendererProps) => ReactNode;
    createButtonTitle?: string;
    permissionOverrides?: Partial<{ canRead: boolean; canCreate: boolean; canUpdate: boolean; canDelete: boolean; canImport: boolean; canExport: boolean; }>;
    defaultSort?: SortEntry[];
    getErrorMessage?: (error: unknown, fallback: string) => string;
}

const registry: EntityConfig[] = [];

export function registerEntity(entity: EntityConfig) {
    const existingIndex = registry.findIndex((item) => item.path === entity.path);

    if (existingIndex >= 0) {
        registry[existingIndex] = entity;
        return;
    }

    registry.push(entity);
}

export function getEntities() {
    return registry;
}
