import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PermissionMatrix } from "@/features/usermanagement/components/PermissionMatrix";

describe("PermissionMatrix", () => {
  it("groups active permissions and reports the selected permission ID when toggled", () => {
    const onToggle = vi.fn();
    render(
      <PermissionMatrix
        permissions={[
          { id: 7, code: "USER_READ", moduleCode: "USER", resource: "USER", action: "READ", isActive: true },
          { id: 8, code: "USER_DELETE", moduleCode: "USER", resource: "USER", action: "DELETE", isActive: false },
        ]}
        selectedPermissionIds={new Set(["7"])}
        onToggle={onToggle}
      />,
    );

    expect(screen.getByRole("button", { name: /User 1 resources.*1 permissions/ })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("heading", { name: "User", level: 3 })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "USER_READ" })).toBeChecked();
    expect(screen.queryByRole("checkbox", { name: "USER_DELETE" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "USER_READ" }));
    expect(onToggle).toHaveBeenCalledWith("7");
  });

  it("keeps backend-registered permissions visible until they are classified", () => {
    render(
      <PermissionMatrix
        permissions={[
          { id: 12, code: "NEW_CAPABILITY_READ", resource: "NEW_CAPABILITY", action: "READ", isActive: true },
        ]}
        selectedPermissionIds={new Set()}
        onToggle={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /Unassigned 1 resources.*1 permissions/ })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("heading", { name: "New Capability", level: 3 })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "NEW_CAPABILITY_READ" })).toBeInTheDocument();
  });

  it("renders a compact internally scrollable matrix container in role mode", () => {
    const onToggle = vi.fn();
    render(
      <PermissionMatrix
        permissions={[
          { id: 1, code: "QUESTION_READ", moduleCode: "ASSESSMENT", resource: "QUESTION", action: "READ", isActive: true },
        ]}
        roles={[{ id: 9, name: "INTERVIEW_RUBRIC_TEACHER", permissionIds: [1] }]}
        onToggle={onToggle}
      />,
    );

    const scrollContainer = screen.getByLabelText("Role permissions matrix scroll container");
    expect(scrollContainer).toHaveClass("overflow-auto");
    fireEvent.click(screen.getByRole("checkbox", { name: "INTERVIEW_RUBRIC_TEACHER: QUESTION_READ" }));
    expect(onToggle).toHaveBeenCalledWith("9", "1");
  });
});
