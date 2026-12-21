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
import AttemptReportPage from "@/features/testmanagement/pages/attempt/AttemptReportPage";
import { WebSocketNotificationProvider } from "@/shared/notification";
import { SlideGenerationQueueProvider } from "@/features/coursemanagement/context/SlideGenerationQueueContext";
import { SlideQueueFloatingWidget } from "@/features/coursemanagement/components/online-course-studio/SlideQueueFloatingWidget";
import { interviewRoutes } from "@/features/interviewmanagement/routes";
import { DEPARTMENT_ADMIN_PATHS, isDepartmentAdminRoutePath } from "@/shared/utils/admin-workspace.utils";

function AppRoutes() {
    const hasStoredAuthentication = useSelector((state: RootState) => state.auth.isAuthenticated);
    const isAuthenticated = hasStoredAuthentication || isDevAuthBypassEnabled;
    const { activeRole, effectivePermissions, hasPermission, access } = usePermissions();
    const { data: moduleGroups = [], isLoading: accessLoading } = useActiveModuleGroups(
        isAuthenticated && !isDevAuthBypassEnabled,
    );

    const moduleRoutes = [...new Map(
        routes.filter((route) => route.isModuleDriven).map((route) => [route.path, route]),
    ).values()];
    const staticRoutes = routes.filter((route) => !route.isModuleDriven);
    const componentRegistry = Object.fromEntries(moduleRoutes.map((route) => [route.path, route]));
    const registeredPaths = new Set(Object.keys(componentRegistry));
    const workspaceGroups = access?.adminWorkspace === "DEPARTMENT"
        ? moduleGroups.map((group) => ({
            ...group,
            modules: group.modules.filter((module) => DEPARTMENT_ADMIN_PATHS.has(module.url ?? "")),
        })).filter((group) => group.modules.length > 0)
        : moduleGroups;
    const allowedModuleGroups = filterAccessibleMenuGroups(
        workspaceGroups,
        effectivePermissions,
        registeredPaths,
        hasPermission,
    );
    const accessibleModules = allowedModuleGroups.flatMap((group) => group.modules);
    const accessibleModuleUrls = new Set(accessibleModules.map((module) => module.url));
    const preferredHomePath = access?.adminWorkspace === "DEPARTMENT"
        ? "/department-dashboard"
        : access?.adminWorkspace === "SYSTEM"
          ? "/dashboard"
          : getHomePathByRole(activeRole, hasPermission);
    const preferredHomeIsRegistered =
        accessibleModuleUrls.has(preferredHomePath) ||
        staticRoutes.some((route) =>
            route.path === preferredHomePath &&
            (!route.requiredPermission || hasPermission(route.requiredPermission)) &&
            (!route.requiredPermissions?.length || (route.requireAll
                ? route.requiredPermissions.every(hasPermission)
                : route.requiredPermissions.some(hasPermission))),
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
                    ? moduleRoutes.map((route) => {
                        const Component = route.component;
                        return (
                            <Route
                                key={route.path}
                                path={route.path}
                                element={<ProtectedRoute requiredPermission={route.requiredPermission}><Component /></ProtectedRoute>}
                            />
                        );
                    })
                    : accessibleModules.map((module) => {
                        if (!module.url) return null;
                        const route = componentRegistry[module.url];
                        if (!route) {
                            return <Route key={"missing-" + (module.id ?? module.url)} path={module.url} element={<Navigate to="/not-found-page" replace />} />;
                        }
                        if (access?.adminWorkspace === "DEPARTMENT" && module.url === "/dashboard") {
                            return (
                                <Route
                                    key={module.id}
                                    path={module.url}
                                    element={<Navigate to={accessibleModuleUrls.has("/department-dashboard") ? "/department-dashboard" : "/unauthorized"} replace />}
                                />
                            );
                        }
                        const Component = route.component;
                        return (
                            <Route
                                key={module.id}
                                path={module.url}
                                element={
                                    <ProtectedRoute
                                        requiredPermission={module.requiredPermissionCode ?? route.requiredPermission}
                                        requiredPermissions={route.requiredPermissions}
                                        requireAll={route.requireAll}
                                    >
                                        <Component />
                                    </ProtectedRoute>
                                }
                            />
                        );
                    })}

                {!isDevAuthBypassEnabled && moduleRoutes
                    .filter((route) => !accessibleModuleUrls.has(route.path)
                        && !(access?.adminWorkspace === "DEPARTMENT" && route.path === "/dashboard"))
                    .map((route) => (
                        <Route
                            key={"denied-" + route.path}
                            path={route.path}
                            element={<Navigate to="/unauthorized" replace />}
                        />
                    ))}

                {access?.adminWorkspace === "DEPARTMENT" && (
                    <Route
                        path="/dashboard"
                        element={<Navigate to={accessibleModuleUrls.has("/department-dashboard") ? "/department-dashboard" : "/unauthorized"} replace />}
                    />
                )}

                {staticRoutes.filter((route) => !route.isPublic && route.layout !== "standalone").map((route) => {
                    const Component = route.component;
                    if (access?.adminWorkspace === "DEPARTMENT" && !isDepartmentAdminRoutePath(route.path)) {
                        return <Route key={route.path} path={route.path} element={<Navigate to="/unauthorized" replace />} />;
                    }
                    if (access?.adminWorkspace === "DEPARTMENT" && route.path === "/dashboard") {
                        return <Route key={route.path} path={route.path} element={<Navigate to={accessibleModuleUrls.has("/department-dashboard") ? "/department-dashboard" : "/unauthorized"} replace />} />;
                    }
                    return (
                        <Route
                            key={route.path}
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
                const departmentWorkspaceBlocked = access?.adminWorkspace === "DEPARTMENT"
                    && !route.isPublic
                    && !isDepartmentAdminRoutePath(route.path);
                return <Route key={route.path} path={route.path} element={route.isPublic ? <Component /> : departmentWorkspaceBlocked ? <Navigate to="/unauthorized" replace /> : (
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
                    <SlideGenerationQueueProvider>
                        <AppRoutes />
                        <SlideQueueFloatingWidget />
                    </SlideGenerationQueueProvider>
                </WebSocketNotificationProvider>
            </RoleSwitchProvider>
        </AuthProvider>
    );
}

function App() {
    return (
        <BrowserRouter>
            <Toaster duration={1500} position="bottom-right" closeButton richColors toastOptions={{ className: "p-4" }} />
            <Routes>
                <Route path="/join/:token" element={<JoinExamPage />} />
                <Route path="/exam" element={<GuestExamPage />} />
                <Route path="/exam/attempts/:attemptId/report" element={<AttemptReportPage guest />} />
                <Route path="/attempts/:attemptId/report" element={<AttemptReportPage />} />
                {interviewRoutes}
                <Route path="*" element={<StaffApp />} />
            </Routes>
        </BrowserRouter>
    );
}

export default App;
