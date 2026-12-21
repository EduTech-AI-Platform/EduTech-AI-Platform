import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PersistentMainLayout } from "./PersistentMainLayout";

const access = vi.hoisted(() => ({ role: "INSTRUCTOR", permissions: new Set<string>() }));
const menu = vi.hoisted(() => ({ interviews: [] as string[] }));
vi.mock("@/shared/components/datatable/iconMap", () => ({ iconMap: { menu: () => null } }));
vi.mock("@/shared/components/layout/HeaderRight", () => ({ default: () => <span>Account menu</span> }));
vi.mock("@/shared/components/layout/StudentNavbar", () => ({ StudentNavbar: () => <nav>Student menu</nav> }));
vi.mock("@/shared/components/layout/DynamicBreadcrumbs.tsx", () => ({ default: () => <span /> }));
vi.mock("@/shared/hooks/usePermissions", () => ({
    usePermissions: () => ({ activeRole: access.role, hasPermission: (code: string) => access.permissions.has(code) }),
}));
vi.mock("@/shared/hooks/useSidebarMenus", () => ({
    useActiveModuleGroups: () => ({ data: [{ id: 1, name: "System Management", modules: [{ id: 11, title: "Users", url: "/users", icon: "menu" }] },
        ...(menu.interviews.length ? [{ id: 2, name: "Server Interviews", modules: menu.interviews.map((url, index) => ({ id: 20 + index, title: url, url, icon: "menu" })) }] : [])] }),
}));

function mount() {
    return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/dashboard"]}><Routes>
        <Route element={<PersistentMainLayout />}><Route path="/dashboard" element={<h1>Dashboard</h1>} /></Route>
    </Routes></MemoryRouter></QueryClientProvider>);
}

describe("Sidebar rubric entries", () => {
    beforeEach(() => {
        menu.interviews = [];
        window.matchMedia = vi.fn().mockImplementation(query => ({ matches: false, media: query, onchange: null,
            addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn() }));
    });

    it("lets an instructor who can read question banks and assessments open rubric management", () => {
        access.role = "INSTRUCTOR";
        access.permissions = new Set(["QUESTION_BANK_READ", "QUESTION_READ", "ASSESSMENT_READ"]);
        mount();

        fireEvent.click(screen.getByRole("button", { name: "Question Management" }));

        expect(screen.getByRole("link", { name: "Rubrics" })).toHaveAttribute("href", "/rubrics");
        expect(screen.getByRole("link", { name: "Questions" })).toHaveAttribute("href", "/question-rubrics");
    });

    it("hides rubric management from users without ASSESSMENT_READ", () => {
        access.role = "INSTRUCTOR";
        access.permissions = new Set(["QUESTION_BANK_READ"]);
        mount();

        fireEvent.click(screen.getByRole("button", { name: "Question Management" }));

        expect(screen.queryByRole("link", { name: "Rubrics" })).toBeNull();
        expect(screen.queryByRole("link", { name: "Questions" })).toBeNull();
    });

    it("shows no question management group without QUESTION_BANK_READ", () => {
        access.role = "INSTRUCTOR";
        access.permissions = new Set(["ASSESSMENT_READ"]);
        mount();

        expect(screen.queryByRole("button", { name: "Question Management" })).toBeNull();
    });

    it("groups questions and shared assessment tools under interview management exactly once", () => {
        access.role = "INSTRUCTOR";
        access.permissions = new Set(["INTERVIEW_READ", "ASSESSMENT_READ", "QUESTION_READ"]);
        mount();
        fireEvent.click(screen.getByRole("button", { name: "Interview Management" }));
        expect(screen.getByRole("link", { name: "Interview rubrics" })).toHaveAttribute("href", "/rubrics?kind=INTERVIEW");
        expect(screen.getByRole("link", { name: "Recording policies" })).toHaveAttribute("href", "/interview-policies");
        expect(screen.getByRole("link", { name: "Course Audit" })).toHaveAttribute("href", "/audit-course");
        expect(screen.getByRole("link", { name: "Interview Question Sets" })).toHaveAttribute("href", "/interview-questions");
    });

    it("lists interview reports for people who can read interviews", () => {
        access.role = "INSTRUCTOR";
        access.permissions = new Set(["INTERVIEW_READ"]);
        mount();

        fireEvent.click(screen.getByRole("button", { name: "Interview Management" }));

        expect(screen.getByRole("link", { name: "Interview Dashboard" })).toHaveAttribute("href", "/interview-dashboard");
        expect(screen.getByRole("link", { name: "Interview Reports" })).toHaveAttribute("href", "/interview-reports");
    });

    it("adds interview reports to the interview group the server already sends", () => {
        access.role = "INSTRUCTOR";
        access.permissions = new Set(["INTERVIEW_READ"]);
        menu.interviews = ["/interviews", "/interview-templates", "/interview-settings", "/interviews/review"];
        mount();

        expect(screen.queryByRole("button", { name: "Interview Management" })).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Server Interviews" }));

        expect(screen.getByRole("link", { name: "Interview Dashboard" })).toHaveAttribute("href", "/interview-dashboard");
        expect(screen.getByRole("link", { name: "Interview Reports" })).toHaveAttribute("href", "/interview-reports");
    });
});
