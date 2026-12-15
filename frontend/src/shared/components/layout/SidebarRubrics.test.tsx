import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PersistentMainLayout } from "./PersistentMainLayout";

const access = vi.hoisted(() => ({ role: "INSTRUCTOR", permissions: new Set<string>() }));
vi.mock("@/shared/components/datatable/iconMap", () => ({ iconMap: { menu: () => null } }));
vi.mock("@/shared/components/layout/HeaderRight", () => ({ default: () => <span>Account menu</span> }));
vi.mock("@/shared/components/layout/StudentNavbar", () => ({ StudentNavbar: () => <nav>Student menu</nav> }));
vi.mock("@/shared/components/layout/DynamicBreadcrumbs.tsx", () => ({ default: () => <span /> }));
vi.mock("@/shared/hooks/usePermissions", () => ({
    usePermissions: () => ({ activeRole: access.role, hasPermission: (code: string) => access.permissions.has(code) }),
}));
vi.mock("@/shared/hooks/useSidebarMenus", () => ({
    useActiveModuleGroups: () => ({ data: [{ id: 1, name: "System Management", modules: [{ id: 11, title: "Users", url: "/users", icon: "menu" }] }] }),
}));

function mount() {
    return render(<MemoryRouter initialEntries={["/dashboard"]}><Routes>
        <Route element={<PersistentMainLayout />}><Route path="/dashboard" element={<h1>Dashboard</h1>} /></Route>
    </Routes></MemoryRouter>);
}

describe("Sidebar rubric entries", () => {
    beforeEach(() => {
        window.matchMedia = vi.fn().mockImplementation(query => ({ matches: false, media: query, onchange: null,
            addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn() }));
    });

    it("lets an instructor who can read question banks and assessments open rubric management", () => {
        access.role = "INSTRUCTOR";
        access.permissions = new Set(["QUESTION_BANK_READ", "QUESTION_READ", "ASSESSMENT_READ"]);
        mount();

        fireEvent.click(screen.getByRole("button", { name: "Question Management" }));

        expect(screen.getByRole("link", { name: "Rubrics" })).toHaveAttribute("href", "/rubrics");
        expect(screen.getByRole("link", { name: "Questions & Rubrics" })).toHaveAttribute("href", "/question-rubrics");
    });

    it("hides rubric management from users without ASSESSMENT_READ", () => {
        access.role = "INSTRUCTOR";
        access.permissions = new Set(["QUESTION_BANK_READ"]);
        mount();

        fireEvent.click(screen.getByRole("button", { name: "Question Management" }));

        expect(screen.queryByRole("link", { name: "Rubrics" })).toBeNull();
        expect(screen.queryByRole("link", { name: "Questions & Rubrics" })).toBeNull();
    });

    it("shows no question management group without QUESTION_BANK_READ", () => {
        access.role = "INSTRUCTOR";
        access.permissions = new Set(["ASSESSMENT_READ"]);
        mount();

        expect(screen.queryByRole("button", { name: "Question Management" })).toBeNull();
    });
});
