import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FormModal } from "./FormModal";

const schema = { entityName: "department", idField: "id", fields: [
  { name: "code", label: "Department Code", type: "text" },
  { name: "locationId", label: "Location", type: "relation", relation: { valueField: "id", labelField: "name" } },
  { name: "isActive", label: "Status", type: "boolean" },
] };

describe("User Management sheet layout", () => {
  it("opts into balanced fields while keeping the original submit values", () => {
    const save = vi.fn();
    render(<FormModal open onClose={vi.fn()} schema={schema} appearance="management" title="Create Department" onSubmit={save} relationOptions={{ locationId: [{ id: 1, name: "Hanoi" }] }} />);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveClass("um-form", "um-form-sheet");
    expect(screen.getByRole("combobox", { name: "Location" })).toHaveAttribute("id", "locationId");
    const status = screen.getByRole("switch", { name: "Status" });
    expect(status.parentElement).toHaveAttribute("data-form-boolean");
    fireEvent.change(screen.getByLabelText("Department Code"), { target: { value: "ENG" } });
    fireEvent.click(status);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(save).toHaveBeenCalledWith({ code: "ENG", locationId: "", isActive: true });
    expect(dialog.querySelector(".um-sheet-body")).not.toContainElement(screen.getByRole("button", { name: "Save" }));
  });
  it("keeps other modules on the default appearance", () => {
    render(<FormModal open onClose={vi.fn()} schema={schema} onSubmit={vi.fn()} />);
    expect(screen.getByRole("dialog")).not.toHaveClass("um-form");
  });
});
