import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StudentNavbar } from "./StudentNavbar";

const auth = vi.hoisted(() => ({ permissions: [] as string[] }));
vi.mock("@/shared/components/layout/HeaderRight", () => ({ default: () => <span>Account menu</span> }));
vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    activeRole: "TRAINEE",
    hasPermission: (permission: string) => auth.permissions.includes(permission),
  }),
}));
vi.mock("@/shared/hooks/useSidebarMenus", () => ({ useActiveModuleGroups: () => ({ data: [] }) }));

function mount() {
  return render(
    <MemoryRouter initialEntries={["/student"]}>
      <StudentNavbar />
      <Routes>
        <Route path="/student" element={<p>Student home</p>} />
        <Route path="/my-assessments" element={<p>My assessments page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("StudentNavbar my assessments entry", () => {
  beforeEach(() => {
    auth.permissions = [];
  });

  it("shows the entry to a trainee who can take assessments and opens the page", () => {
    auth.permissions = ["ASSESSMENT_TAKE"];
    mount();

    fireEvent.click(screen.getByRole("button", { name: "My Assessments" }));

    expect(screen.getByText("My assessments page")).toBeTruthy();
  });

  it("hides the entry when the account cannot take assessments", () => {
    mount();

    expect(screen.queryByRole("button", { name: "My Assessments" })).toBeNull();
  });
});
