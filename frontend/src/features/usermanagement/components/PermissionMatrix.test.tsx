import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PermissionMatrix } from "@/features/usermanagement/components/PermissionMatrix";

describe("PermissionMatrix", () => {
  it("groups active permissions and reports the selected permission ID when toggled", () => {
    const onToggle = vi.fn();
    render(
      <PermissionMatrix
        permissions={[
          { id: 7, code: "USER_READ", moduleCode: "USER", functionCode: "USER", action: "READ", isActive: true },
          { id: 8, code: "USER_DELETE", moduleCode: "USER", functionCode: "USER", action: "DELETE", isActive: false },
        ]}
        selectedPermissionIds={new Set(["7"])}
        onToggle={onToggle}
      />,
    );

    expect(screen.getByRole("heading", { name: "USER", level: 2 })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "USER_READ" })).toBeChecked();
    expect(screen.queryByRole("checkbox", { name: "USER_DELETE" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "USER_READ" }));
    expect(onToggle).toHaveBeenCalledWith("7");
  });
});
