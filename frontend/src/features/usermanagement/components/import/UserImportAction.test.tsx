import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { UserImportAction } from "./UserImportAction";
vi.mock("@/features/usermanagement/api", () => ({ userApi: {} }));
vi.mock("@/shared/components/PermissionGate", () => ({ PermissionGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
function Location() { const location = useLocation(); return <output>{location.pathname}{location.search}</output>; }
describe("Department import entry", () => {
  it("opens the existing wizard with the selected department", () => {
    render(<MemoryRouter initialEntries={["/department-users"]}><UserImportAction departmentId={11} /><Location /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Import users" }));
    expect(screen.getByText("/users/import?departmentId=11")).toBeInTheDocument();
  });
  it("disables the action for an inactive department", () => {
    render(<MemoryRouter><UserImportAction departmentId={11} disabled /></MemoryRouter>);
    expect(screen.getByRole("button", { name: "Import users" })).toBeDisabled();
  });
});
