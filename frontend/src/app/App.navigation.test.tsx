import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RootState } from "@/shared/auth/store/store";
import App from "./App";
const auth = vi.hoisted(() => ({ authenticated: true, permissions: ["USER_READ"] }));
vi.mock("react-redux", () => ({ useDispatch: () => vi.fn(), useSelector: (selector: (state: RootState) => unknown) => selector({ auth: { isAuthenticated: auth.authenticated } } as RootState) }));
vi.mock("@/shared/auth/context/AuthContext", () => ({ AuthProvider: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/shared/auth/context/RoleSwitchContext", () => ({ RoleSwitchProvider: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/shared/notification", () => ({ WebSocketNotificationProvider: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/shared/auth/dev-auth", () => ({ isDevAuthBypassEnabled: false }));
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({
    activeRole: "STAFF", effectivePermissions: auth.permissions, isAccessLoading: false,
    hasPermission: (permission: string) => auth.permissions.includes(permission),
    hasAnyPermission: (permissions: string[]) => permissions.some(permission => auth.permissions.includes(permission)),
    hasAllPermissions: (permissions: string[]) => permissions.every(permission => auth.permissions.includes(permission)),
}) }));
vi.mock("@/shared/hooks/useSidebarMenus", () => ({ useActiveModuleGroups: () => ({ isLoading: false, data: [{ id: 1, name: "Management", modules: [
    { id: 1, title: "Dashboard", url: "/dashboard" }, { id: 2, title: "Users", url: "/users", requiredPermissionCode: "USER_READ" },
] }] }) }));
vi.mock("@/shared/components/layout/Sidebar.tsx", () => ({ SidebarMenu: () => <aside>Sidebar</aside> }));
vi.mock("@/shared/components/layout/HeaderRight", () => ({ default: () => <span>Account</span> }));
vi.mock("@/shared/components/layout/StudentNavbar", () => ({ StudentNavbar: () => <nav>Student menu</nav> }));
vi.mock("@/shared/components/layout/DynamicBreadcrumbs.tsx", () => ({ default: () => <span>Breadcrumbs</span> }));
vi.mock("@/app/pages/error/NotFoundRedirect", () => ({ NotFoundRedirect: () => <h1>Missing page</h1> }));
vi.mock("@/app/router/component-registry", async () => {
    const { MainLayout } = await import("@/shared/components/layout/MainLayout");
    const { Link } = await import("react-router-dom");
    return { routes: [
        { path: "/dashboard", isModuleDriven: true, component: () => <MainLayout><h1>Dashboard</h1><Link to="/users">Open users</Link></MainLayout> },
        { path: "/users", isModuleDriven: true, component: () => <MainLayout><h1>Users</h1></MainLayout> },
        { path: "/report", requiredPermission: "REPORT_READ", component: () => <MainLayout><h1>Report</h1></MainLayout> },
        { path: "/assessment/1", layout: "standalone", requiredPermission: "USER_READ", component: () => <h1>Exam</h1> },
        { path: "/login", isPublic: true, component: () => <h1>Login</h1> },
        { path: "/unauthorized", isPublic: true, component: () => <h1>Forbidden</h1> },
    ] };
});
function mount(path: string) { window.history.replaceState({}, "", path); return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><App /></QueryClientProvider>); }
describe("Application layout routing", () => {
    beforeEach(() => {
        auth.authenticated = true;
        window.matchMedia = vi.fn().mockImplementation(query => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    });
    it("retains one layout between different protected route components", async () => {
        mount("/dashboard");
        const sidebar = screen.getByRole("complementary");
        fireEvent.click(screen.getByRole("link", { name: "Open users" }));
        expect(await screen.findByRole("heading", { name: "Users" })).toBeInTheDocument();
        expect(screen.getAllByRole("complementary")).toHaveLength(1);
        expect(screen.getByRole("complementary")).toBe(sidebar);
    });
    it("keeps public and exam screens outside the shared chrome", () => {
        const first = mount("/login");
        expect(screen.getByRole("heading", { name: "Login" })).toBeInTheDocument();
        expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
        first.unmount();
        mount("/assessment/1");
        expect(screen.getByRole("heading", { name: "Exam" })).toBeInTheDocument();
        expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    });
    it("still redirects unauthenticated users to login", async () => {
        auth.authenticated = false;
        mount("/users");
        expect(await screen.findByRole("heading", { name: "Login" })).toBeInTheDocument();
        expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    });
    it("still rejects a route when its permission is missing", async () => {
        mount("/report");
        expect(await screen.findByRole("heading", { name: "Forbidden" })).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Report" })).not.toBeInTheDocument();
    });
});
