import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PersistentMainLayout } from "./PersistentMainLayout";
import { MainLayout } from "./MainLayout";

const probes = vi.hoisted(() => ({ user: vi.fn(() => null), course: vi.fn(() => null) }));
const permissions = vi.hoisted(() => ({ questionRead: true }));
vi.mock("@/shared/components/datatable/iconMap", () => ({ iconMap: { users: probes.user, book: probes.course, menu: probes.user } }));
vi.mock("@/shared/components/layout/HeaderRight", () => ({ default: () => <span>Account menu</span> }));
vi.mock("@/shared/components/layout/StudentNavbar", () => ({ StudentNavbar: () => <nav>Student menu</nav> }));
vi.mock("@/shared/components/layout/DynamicBreadcrumbs.tsx", () => ({ default: ({ pathTitles }: { pathTitles?: Record<string, string> }) => <span>{pathTitles?.page}</span> }));
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({ activeRole: "TEACHER", hasPermission: (permission: string) => permission !== "QUESTION_READ" || permissions.questionRead }) }));
const groups = [
    { id: 1, name: "User Management", modules: [{ id: 11, title: "Users", url: "/users", icon: "users" }, { id: 12, title: "Roles", url: "/roles", icon: "users" }] },
    { id: 2, name: "Course Management", modules: [{ id: 21, title: "Classes", url: "/classes", icon: "book" }] },
    { id: 3, name: "Assessment Management", modules: [{ id: 30, title: "Assessments", url: "/assessments", icon: "book" }, { id: 31, title: "Question Banks", url: "/question-banks", icon: "book" }] },
];
vi.mock("@/shared/hooks/useSidebarMenus", () => ({ useActiveModuleGroups: () => ({ data: groups }) }));
function Page({ name }: { name: string }) { return <MainLayout pathName={{ page: name }}><h1>{name} content</h1></MainLayout>; }
function HistoryControls() { const navigate = useNavigate(); return <button onClick={() => navigate(-1)}>History back</button>; }
function mount(path = "/dashboard") {
    return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={[path]}><HistoryControls /><Routes>
        <Route element={<PersistentMainLayout />}>
            <Route path="/permissions" element={<PageScaffold title="Permissions"><p>Permission data</p></PageScaffold>} />
            <Route path="/dashboard" element={<Page name="Dashboard" />} />
            <Route path="/users" element={<Page name="Users" />} />
            <Route path="/users/:id/edit" element={<Page name="Edit user" />} />
            <Route path="/roles" element={<Page name="Roles" />} />
            <Route path="/classes" element={<Page name="Classes" />} />
            <Route path="/ai-interviews/new" element={<Page name="New interview" />} />
            <Route path="/interview-questions" element={<Page name="Interview Question Sets" />} />
        </Route>
        <Route path="/login" element={<h1>Login</h1>} />
    </Routes></MemoryRouter></QueryClientProvider>);
}
describe("Persistent sidebar navigation", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.clearAllMocks();
        permissions.questionRead = true;
        window.matchMedia = vi.fn().mockImplementation(query => ({ matches: false, media: query, onchange: null,
            addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn() }));
    });
    it("keeps the Interviews link selected while creating a private invitation", () => {
        mount("/ai-interviews/new");
        expect(screen.getByRole("link", { name: "Interviews" })).toHaveAttribute("aria-current", "page");
    });
    it("opens Interview Question Sets from Interview Management when permitted", async () => {
        mount();
        fireEvent.click(screen.getByRole("button", { name: "Assessment Management" }));
        expect(screen.queryByRole("link", { name: "Interview Question Sets" })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Interview Management" }));
        fireEvent.click(screen.getByRole("link", { name: "Interview Question Sets" }));
        expect(await screen.findByRole("heading", { name: "Interview Question Sets content" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Interview Question Sets" })).toHaveAttribute("aria-current", "page");
    });
    it("hides Interview Question Sets without question read permission", () => {
        permissions.questionRead = false;
        mount();
        fireEvent.click(screen.getByRole("button", { name: "Assessment Management" }));
        expect(screen.queryByRole("link", { name: "Interview Question Sets" })).not.toBeInTheDocument();
    });
    it("keeps one Copilot trigger mounted across persistent layout routes", async () => {
        mount();
        const trigger = screen.getByRole("button", { name: "Open AI Copilot" });
        fireEvent.click(screen.getByRole("button", { name: "User Management" }));
        fireEvent.click(screen.getByRole("link", { name: "Users" }));
        expect(await screen.findByRole("heading", { name: "Users content" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Open AI Copilot" })).toBe(trigger);
    });
    it("starts with inactive parent modules closed", () => {
        mount();
        expect(screen.getByRole("button", { name: "User Management" })).toHaveAttribute("aria-expanded", "false");
        expect(screen.getByRole("button", { name: "Course Management" })).toHaveAttribute("aria-expanded", "false");
    });
    it("keeps the same sidebar DOM, scroll and manually opened groups on navigation", async () => {
        mount();
        fireEvent.click(screen.getByRole("button", { name: "User Management" }));
        fireEvent.click(screen.getByRole("button", { name: "Course Management" }));
        const scroller = document.querySelector('[data-sidebar="content"]') as HTMLElement;
        scroller.scrollTop = 360;
        const pageContent = screen.getByRole("heading", { name: "Dashboard content" }).closest("main")!;
        pageContent.scrollTop = 240;
        probes.course.mockClear();
        fireEvent.click(screen.getByRole("link", { name: "Users" }));
        expect(await screen.findByRole("heading", { name: "Users content" })).toBeInTheDocument();
        expect(document.querySelector('[data-sidebar="content"]')).toBe(scroller);
        expect(scroller.scrollTop).toBe(360);
        expect(pageContent.scrollTop).toBe(0);
        expect(screen.getByRole("link", { name: "Users" })).toHaveAttribute("aria-current", "page");
        expect(screen.getByRole("button", { name: "Course Management" })).toHaveAttribute("aria-expanded", "true");
        expect(probes.course).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole("link", { name: "Roles" }));
        expect(await screen.findByRole("heading", { name: "Roles content" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Roles" })).toHaveAttribute("aria-current", "page");
        expect(screen.getByRole("link", { name: "Users" })).not.toHaveAttribute("aria-current");
        expect(probes.course).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole("button", { name: "History back" }));
        await waitFor(() => expect(screen.getByRole("link", { name: "Users" })).toHaveAttribute("aria-current", "page"));
        expect(scroller.scrollTop).toBe(360);
        expect(screen.getAllByText("Users")).toHaveLength(2);
    });
    it("opens and targets the matching parent on a direct nested URL", () => {
        mount("/users/42/edit");
        expect(screen.getByRole("button", { name: "User Management" })).toHaveAttribute("aria-expanded", "true");
        expect(screen.getByRole("button", { name: "Course Management" })).toHaveAttribute("aria-expanded", "false");
        expect(screen.getByRole("link", { name: "Users" })).toHaveAttribute("aria-current", "page");
        expect(screen.getByText("Edit user")).toBeInTheDocument();
        expect(document.querySelectorAll('[data-sidebar="content"]')).toHaveLength(1);
    });
    it("scrolls only enough to reveal an active item outside the sidebar viewport", () => {
        vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
            const isContent = this.dataset.sidebar === "content";
            const isSelected = this.matches('a[aria-current="page"]');
            const top = isSelected ? 900 : 0;
            const height = isContent ? 300 : isSelected ? 24 : 0;
            return { top, bottom: top + height, left: 0, right: 200, width: 200, height, x: 0, y: top, toJSON: () => ({}) };
        });
        mount("/users/42/edit");
        const scroller = document.querySelector('[data-sidebar="content"]') as HTMLElement;
        expect(scroller.scrollTop).toBe(624);
    });
    it("renders the shared page header inside one persistent shell", () => {
        mount("/permissions");
        expect(screen.getAllByRole("heading", { level: 1, name: "Permissions" })).toHaveLength(1);
        expect(screen.getByRole("region", { name: "Permissions" })).toBeInTheDocument();
        expect(document.querySelectorAll('[data-sidebar="content"]')).toHaveLength(1);
        expect(screen.getByRole("button", { name: "Open navigation menu" })).toHaveClass("md:hidden");
    });
});
