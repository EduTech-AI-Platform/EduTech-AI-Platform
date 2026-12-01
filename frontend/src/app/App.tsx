import { PersistentMainLayout } from "@/shared/components/layout/PersistentMainLayout";
import { useSelector } from "react-redux";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { ProtectedRoute } from "@/shared/components/ProtectedRoute";
import { AuthProvider } from "@/shared/auth/context/AuthContext";
import { RoleSwitchProvider } from "@/shared/auth/context/RoleSwitchContext";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { useActiveModuleGroups } from "@/shared/hooks/useSidebarMenus";
import { NotFoundRedirect } from "@/app/pages/error/NotFoundRedirect";
import { routes } from "@/app/router/component-registry";
import type { RootState } from "@/shared/auth/store/store";
import { filterAccessibleMenuGroups } from "@/shared/utils/access-menu.utils";
import {
    getHomePathByRole,
    INSTRUCTOR_DASHBOARD_PERMISSION,
    TRAINEE_DASHBOARD_PERMISSION,
} from "@/shared/utils/rbac.utils";
import { isDevAuthBypassEnabled } from "@/shared/auth/dev-auth";
import JoinExamPage from "@/features/testmanagement/pages/guest/JoinExamPage";
import GuestExamPage from "@/features/testmanagement/pages/guest/GuestExamPage";
import { WebSocketNotificationProvider } from "@/shared/notification";

function AppRoutes() {
    const hasStoredAuthentication = useSelector((state: RootState) => state.auth.isAuthenticated);
    const isAuthenticated = hasStoredAuthentication || isDevAuthBypassEnabled;
    const { activeRole, effectivePermissions, hasPermission } = usePermissions();
    const { data: moduleGroups = [], isLoading: accessLoading } = useActiveModuleGroups(
        isAuthenticated && !isDevAuthBypassEnabled,
    );

    const moduleRoutes = [...new Map(
        routes.filter((route) => route.isModuleDriven).map((route) => [route.path, route]),
    ).values()];
    const tagManagementPaths = ["/question-tag-groups", "/question-tags"];
    const canManageQuestionTags = activeRole?.toUpperCase() === "ADMIN";
    const componentRegistry = Object.fromEntries(moduleRoutes.map((route) => [route.path, route.component]));
    const allowedModuleGroups = filterAccessibleMenuGroups(
        moduleGroups,
        effectivePermissions,
        new Set(Object.keys(componentRegistry)),
    )
        .map((group) => ({
            ...group,
            modules: group.modules.filter((module) =>
                canManageQuestionTags || !tagManagementPaths.includes(module.url ?? ""),
            ),
        }))
        .filter((group) => group.modules.length > 0);
    const accessibleModuleUrls = new Set(allowedModuleGroups.flatMap((group) => group.modules.map((module) => module.url)));
    const adminCatalogRoutes = activeRole?.toUpperCase() === "ADMIN"
        ? moduleRoutes.filter((route) =>
            ["/question-tag-groups", "/question-tags", "/question-banks", "/coding-problems"].includes(route.path) &&
            !accessibleModuleUrls.has(route.path),
        )
        : [];
    const staticRoutes = routes.filter((route) => !route.isModuleDriven);
    const accessibleModules = allowedModuleGroups.flatMap((group) => group.modules);
    const preferredHomePath = getHomePathByRole(activeRole, hasPermission);
    const preferredHomeIsRegistered =
        accessibleModules.some((module) => module.url === preferredHomePath) ||
        staticRoutes.some(
            (route) =>
                route.path === preferredHomePath &&
                (!route.requiredPermission || hasPermission(route.requiredPermission)),
        );
    const homePath = isDevAuthBypassEnabled
        ? "/question-banks"
        : !isAuthenticated
          ? "/login"
          : preferredHomeIsRegistered
            ? preferredHomePath
            : hasPermission(TRAINEE_DASHBOARD_PERMISSION)
              ? "/student"
              : hasPermission(INSTRUCTOR_DASHBOARD_PERMISSION)
                ? "/teacher"
                : accessibleModules[0]?.url ?? "/unauthorized";

    if (isAuthenticated && !isDevAuthBypassEnabled && accessLoading) {
        return <div className="flex min-h-screen items-center justify-center">Loading access…</div>;
    }

    return (
        <Routes>
            <Route path="/" element={<Navigate to={homePath} replace />} />

            <Route element={<ProtectedRoute><PersistentMainLayout /></ProtectedRoute>}>
                {isDevAuthBypassEnabled
                    ? routes.filter((route) => route.isModuleDriven).map((route) => {
                        const Component = route.component;
                        return (
                            <Route
                                key={route.path}
                                path={route.path}
                                element={
                                    <ProtectedRoute requiredPermission={route.requiredPermission}>
                                        <Component />
                                    </ProtectedRoute>
                                }
                            />
                        );
                    })
                    : allowedModuleGroups.flatMap((group) =>
                        group.modules.map((module) => {
                            if (!module.url) return null;
                            const Component = componentRegistry[module.url];
                            if (!Component) {
                                return <Route key={`missing-${module.id ?? module.url}`} path={module.url} element={<Navigate to="/not-found-page" replace />} />;
                            }
                            return (
                                <Route
                                    key={module.id}
                                    path={module.url}
                                    element={
                                        <ProtectedRoute requiredPermission={module.requiredPermissionCode}>
                                            <Component />
                                        </ProtectedRoute>
                                    }
                                />
                            );
                        }),
                    )}

                {adminCatalogRoutes.map((route) => {
                    const Component = route.component;
                    return (
                        <Route
                            key={`admin-${route.path}`}
                            path={route.path}
                            element={<ProtectedRoute requiredPermission={route.requiredPermission}><Component /></ProtectedRoute>}
                        />
                    );
                })}

                {staticRoutes.filter((route) => !route.isPublic && route.layout !== "standalone").map((route, index) => {
                    const Component = route.component;
                    return (
                        <Route
                            key={index}
                            path={route.path}
                            element={
                                <ProtectedRoute
                                    requiredPermission={route.requiredPermission}
                                    requiredPermissions={route.requiredPermissions}
                                    requireAll={route.requireAll}
                                >
                                    <Component />
                                </ProtectedRoute>
                            }
                        />
                    );
                })}

            </Route>
            {staticRoutes.filter((route) => route.isPublic || route.layout === "standalone").map((route) => {
                const Component = route.component;
                return <Route key={route.path} path={route.path} element={route.isPublic ? <Component /> : (
                    <ProtectedRoute requiredPermission={route.requiredPermission} requiredPermissions={route.requiredPermissions} requireAll={route.requireAll}>
                        <Component />
                    </ProtectedRoute>
                )} />;
            })}
            <Route path="*" element={<NotFoundRedirect />} />
        </Routes>
    );
}

function StaffApp() {
    return (
        <AuthProvider>
            <RoleSwitchProvider>
                <WebSocketNotificationProvider>
                    <AppRoutes />
                </WebSocketNotificationProvider>
            </RoleSwitchProvider>
        </AuthProvider>
    );
}

function App() {
    return (
        <BrowserRouter>
            <Toaster
                duration={1500}
                position="bottom-right"
                closeButton
                richColors
                toastOptions={{ className: "p-4" }}
            />
            <Routes>
                <Route path="/join/:token" element={<JoinExamPage />} />
                <Route path="/exam" element={<GuestExamPage />} />
                <Route path="*" element={<StaffApp />} />
            </Routes>
        </BrowserRouter>
    );
}

export default App;
