import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PersistentMainLayout } from "./PersistentMainLayout";
import { MainLayout } from "./MainLayout";

const probes = vi.hoisted(() => ({ user: vi.fn(() => null), course: vi.fn(() => null) }));
const permissions = vi.hoisted(() => ({ questionRead: true, accessReady: true }));
const effectivePolicy = vi.hoisted(() => vi.fn());
vi.mock("@/shared/components/copilot/copilot.api", () => ({ copilotApi: { effectivePolicy } }));
const enabledPolicy = {
    enabled: true, voiceEnabled: true, directCreateEnabled: true, batchCreateEnabled: true,
    allowedActionIds: ["CREATE_USER"], queries: [],
};
vi.mock("@/shared/components/datatable/iconMap", () => ({ iconMap: { users: probes.user, book: probes.course, menu: probes.user } }));
vi.mock("@/shared/components/layout/HeaderRight", () => ({ default: () => <span>Account menu</span> }));
vi.mock("@/shared/components/layout/StudentNavbar", () => ({ StudentNavbar: () => <nav>Student menu</nav> }));
vi.mock("@/shared/components/layout/DynamicBreadcrumbs.tsx", () => ({ default: ({ pathTitles }: { pathTitles?: Record<string, string> }) => <span>{pathTitles?.page}</span> }));
vi.mock("@/shared/hooks/usePermissions", () => ({
    usePermissions: () => ({
        user: { email: "teacher@example.org" }, access: permissions.accessReady
            ? { permissionCodes: ["USER_CREATE"] } : undefined, isAccessError: false, activeRole: "TEACHER", hasPermission: (permission: string) => permission !== "QUESTION_READ" || permissions.questionRead
    })
}));
const groups = [
    { id: 1, name: "User Management", modules: [{ id: 11, title: "Users", url: "/users", icon: "users" }, { id: 12, title: "Roles", url: "/roles", icon: "users" }] },
    { id: 2, name: "Course Management", modules: [{ id: 21, title: "Classes", url: "/classes", icon: "book" }] },
    { id: 3, name: "Assessment Management", modules: [{ id: 30, title: "Assessments", url: "/assessments", icon: "book" }, { id: 31, title: "Question Banks", url: "/question-banks", icon: "book" }] },
];
vi.mock("@/shared/hooks/useSidebarMenus", () => ({ useActiveModuleGroups: () => ({ data: groups }) }));
function Page({ name }: { name: string }) { return <MainLayout pathName={{ page: name }}><h1>{name} content</h1></MainLayout>; }
function HistoryControls() { const navigate = useNavigate(); return <button onClick={() => navigate(-1)}>History back</button>; }
function mount(path = "/dashboard", client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
    const makeTree = () => <QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><HistoryControls /><Routes>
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
    </Routes></MemoryRouter></QueryClientProvider>;
    const view = render(makeTree());
    return { ...view, client, refresh: () => view.rerender(makeTree()) };
}
describe("Persistent sidebar navigation", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.clearAllMocks();
        permissions.questionRead = true;
        permissions.accessReady = true;
        effectivePolicy.mockReset().mockResolvedValue(enabledPolicy);
        window.matchMedia = vi.fn().mockImplementation(query => ({
            matches: false, media: query, onchange: null,
            addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn()
        }));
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
    it("does not enable cached policy until the remount refetch succeeds", async () => {
        const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        client.setQueryData(["copilot-effective-policy", "teacher@example.org", undefined, undefined], enabledPolicy);
        let resolve!: (value: typeof enabledPolicy) => void;
        effectivePolicy.mockReturnValue(new Promise(done => { resolve = done; }));
        mount("/dashboard", client);
        expect(screen.queryByRole("button", { name: "Open AI Copilot" })).not.toBeInTheDocument();
        await waitFor(() => expect(effectivePolicy).toHaveBeenCalled());
        fireEvent.keyDown(window, { key: "k", ctrlKey: true });
        expect(screen.queryByRole("dialog", { name: "AI Copilot" })).not.toBeInTheDocument();
        await act(async () => resolve(enabledPolicy));
        expect(await screen.findByRole("button", { name: "Open AI Copilot" })).toBeInTheDocument();
    });

    it("does not enable cached policy while the remount fetch is paused offline", async () => {
        const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        client.setQueryData(["copilot-effective-policy", "teacher@example.org", undefined, undefined], enabledPolicy);
        onlineManager.setOnline(false);
        const view = mount("/dashboard", client);
        try {
            await waitFor(() => expect(client.getQueryState(["copilot-effective-policy", "teacher@example.org", undefined, undefined])?.fetchStatus).toBe("paused"));
            expect(screen.queryByRole("button", { name: "Open AI Copilot" })).not.toBeInTheDocument();
            fireEvent.keyDown(window, { key: "k", ctrlKey: true });
            expect(screen.queryByRole("dialog", { name: "AI Copilot" })).not.toBeInTheDocument();
        } finally {
            view.unmount();
            client.clear();
            onlineManager.setOnline(true);
        }
    });

    it.each([
        [null],
        [{ title: "Query", example: "Example" }],
        [{ id: 42, title: "Query", example: "Example" }],
        [{ id: "QUERY", title: null, example: "Example" }],
        [{ id: "QUERY", title: "Query", example: null }],
    ])("fails closed for malformed effective queries %j", async query => {
        effectivePolicy.mockResolvedValue({ ...enabledPolicy, queries: [query] });
        const { client } = mount();
        await waitFor(() => expect(client.getQueryState(["copilot-effective-policy", "teacher@example.org", undefined, undefined])?.status).toBe("success"));
        expect(screen.getByRole("heading", { name: "Dashboard content" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Open AI Copilot" })).not.toBeInTheDocument();
    });

    it("preserves persisted chat while access hydrates on a cold start", async () => {
        const key = "copilot.chat.sessions.v1:anonymous";
        const session = [{
            id: "session", title: "Saved chat", createdAt: 1, updatedAt: 1,
            messages: [{ id: "message", role: "user", content: "Saved chat" }]
        }];
        localStorage.setItem(key, JSON.stringify(session));
        permissions.accessReady = false;
        let resolve!: (value: typeof enabledPolicy) => void;
        effectivePolicy.mockReturnValue(new Promise(done => { resolve = done; }));
        const view = mount();
        try {
            expect(effectivePolicy).not.toHaveBeenCalled();
            permissions.accessReady = true;
            view.refresh();
            await waitFor(() => expect(effectivePolicy).toHaveBeenCalled());
            expect(JSON.parse(localStorage.getItem(key) ?? "[]")[0].messages).toEqual(session[0].messages);
            await act(async () => resolve(enabledPolicy));
            fireEvent.click(await screen.findByRole("button", { name: "Open AI Copilot" }));
            expect(screen.getByText("Saved chat")).toBeInTheDocument();
        } finally {
            view.unmount();
            localStorage.removeItem(key);
        }
    });

    it("preserves persisted chat when policy first resolves after loading", async () => {
        const key = "copilot.chat.sessions.v1:anonymous";
        const session = [{
            id: "session", title: "Saved chat", createdAt: 1, updatedAt: 1,
            messages: [{ id: "message", role: "user", content: "Saved chat" }]
        }];
        localStorage.setItem(key, JSON.stringify(session));
        let resolve!: (value: typeof enabledPolicy) => void;
        effectivePolicy.mockReturnValue(new Promise(done => { resolve = done; }));
        const view = mount();
        try {
            await waitFor(() => expect(effectivePolicy).toHaveBeenCalled());
            await act(async () => resolve(enabledPolicy));
            fireEvent.click(await screen.findByRole("button", { name: "Open AI Copilot" }));
            expect(screen.getByText("Saved chat")).toBeInTheDocument();
            expect(JSON.parse(localStorage.getItem(key) ?? "[]")[0].messages).toEqual(session[0].messages);
        } finally {
            view.unmount();
            localStorage.removeItem(key);
        }
    });

    it("fails closed while policy loads and when the request fails", async () => {
        let reject!: (error: Error) => void;
        effectivePolicy.mockReturnValue(new Promise((_, rejectRequest) => { reject = rejectRequest; }));
        const { client } = mount();
        expect(screen.queryByRole("button", { name: "Open AI Copilot" })).not.toBeInTheDocument();
        await waitFor(() => expect(effectivePolicy).toHaveBeenCalled());
        reject(new Error("unavailable"));
        await waitFor(() => expect(client.getQueryState(["copilot-effective-policy", "teacher@example.org", undefined, undefined])?.status).toBe("error"));
        fireEvent.keyDown(window, { key: "k", ctrlKey: true });
        expect(screen.queryByRole("dialog", { name: "AI Copilot" })).not.toBeInTheDocument();
    });

    it("disables an open drawer when the effective policy refetch fails", async () => {
        const { client } = mount();
        fireEvent.click(await screen.findByRole("button", { name: "Open AI Copilot" }));
        expect(screen.getByRole("dialog", { name: "AI Copilot" })).toBeInTheDocument();
        effectivePolicy.mockRejectedValue(new Error("unavailable"));
        await client.invalidateQueries({ queryKey: ["copilot-effective-policy"] });
        expect(await screen.findByText("AI Copilot is currently disabled by your administrator.")).toBeInTheDocument();
        expect(screen.getByRole("textbox", { name: "Message" })).toBeDisabled();
    });

    it("keeps one Copilot trigger mounted across persistent layout routes", async () => {
        mount();
        const trigger = await screen.findByRole("button", { name: "Open AI Copilot" });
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
