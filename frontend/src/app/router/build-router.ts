import { AutoCrudPage } from "@/shared/components/crud/AutoCrudPage";
import RoleManagementPage from "@/features/usermanagement/pages/role/RoleManagementPage";
import PermissionManagementPage from "@/features/usermanagement/pages/permission/PermissionManagementPage";
import PermissionModuleManagementPage from "@/features/usermanagement/pages/permission-module/PermissionModuleManagementPage";
import PaymentHistoryPage from "@/features/usermanagement/pages/payment/PaymentHistoryPage";
import type { EntityConfig } from "@/shared/types";
import { createElement, type ComponentType } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { normalizeEntityActionPath } from "@/shared/utils/entity-action.utils";

type EntityModule = {
    entityConfig?: EntityConfig;
};

const entityModules = import.meta.glob([
    "../../features/*/crud-configs/**/*.config.ts",
    "../../examples/**/*.config.tsx",
], {
    eager: true,
}) as Record<string, EntityModule>;

type EntityRoute = {
    path: string;
    component: ComponentType<any>;
    isModuleDriven: boolean;
    requiredPermission?: string;
};

const DEFAULT_ACTION_PERMISSION: Record<"create" | "edit" | "detail", "CREATE" | "UPDATE" | "READ"> = {
    create: "CREATE",
    edit: "UPDATE",
    detail: "READ",
};

const EntityDetailRedirect: ComponentType = () => {
    const location = useLocation();
    return createElement(Navigate, { to: `${location.pathname}/detail`, replace: true });
};

const resolvePermissionResource = (entityName: string) => {
    const normalizedName = (entityName || "").trim().toLowerCase();
    if (normalizedName === "module" || normalizedName === "module-group" || normalizedName === "module_group") {
        return "MENU";
    }
    return normalizedName.replace(/[-\s]+/g, "_").toUpperCase();
};

function buildDefaultActionPermission(entity: EntityConfig, action: "create" | "edit" | "detail") {
    const resource = resolvePermissionResource(entity.schema.permissionResource ?? entity.schema.entityName);
    return `${resource}_${DEFAULT_ACTION_PERMISSION[action]}`;
}

function buildEntityActionRoutes(entity: EntityConfig): EntityRoute[] {
    const actionPages = entity.actionPages;
    if (!actionPages) return [];

    const actions: Array<"create" | "edit" | "detail"> = ["create", "edit", "detail"];
    return actions.flatMap((action) => {
        const config = actionPages[action];
        if (!config) return [];

        const normalizedPath = normalizeEntityActionPath(entity.path, config.path);
        const routes: EntityRoute[] = [{
            path: normalizedPath,
            component: () => createElement(config.component, { entity }),
            requiredPermission: config.requiredPermission || buildDefaultActionPermission(entity, action),
            isModuleDriven: false,
        }];

        if (action === "detail" && normalizedPath.endsWith("/detail")) {
            routes.push({
                path: normalizedPath.replace(/\/detail$/, ""),
                component: EntityDetailRedirect,
                requiredPermission: config.requiredPermission || buildDefaultActionPermission(entity, action),
                isModuleDriven: false,
            });
        }

        return routes;
    });
}

function getEntityConfigs(): EntityConfig[] {
    const entitiesByPath = new Map<string, EntityConfig>();
    for (const moduleExports of Object.values(entityModules)) {
        const config = moduleExports.entityConfig;
        if (config) entitiesByPath.set(config.path, config);
    }
    return [...entitiesByPath.values()];
}

export function buildEntityRoutes(): EntityRoute[] {
    const entities = getEntityConfigs();
    const routesByPath = new Map<string, EntityRoute>();

    for (const entity of entities) {
        if (
            entity.schema.entityName === "department" ||
            entity.schema.entityName === "location" ||
            entity.schema.entityName === "trainee" ||
            entity.path === "/departments" ||
            entity.path === "/locations" ||
            entity.path === "/location-department" ||
            entity.path === "/trainees"
        ) {
            continue;
        }

        const page = entity.path === "/roles"
            ? RoleManagementPage
            : entity.path === "/permissions"
                ? PermissionManagementPage
                : entity.path === "/permission-modules"
                    ? PermissionModuleManagementPage
                    : entity.path === "/payments"
                        ? PaymentHistoryPage
            : () => createElement(AutoCrudPage, { entity });
        routesByPath.set(entity.path, {
            path: entity.path,
            component: page,
            isModuleDriven: true,
        });

        for (const actionRoute of buildEntityActionRoutes(entity)) {
            routesByPath.set(actionRoute.path, actionRoute);
        }
    }
    return [...routesByPath.values()];
}
