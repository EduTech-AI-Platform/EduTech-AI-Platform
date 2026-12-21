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

  it("can hide the root option for scoped department parent selection", () => {
    const scopedSchema = {
      entityName: "department",
      idField: "id",
      fields: [
        { name: "parentDepartmentId", label: "Parent Department", type: "relation", relation: {
          valueField: "id", labelField: "name", allowRoot: false,
        } },
      ],
    };
    render(<FormModal open onClose={vi.fn()} schema={scopedSchema} onSubmit={vi.fn()}
      relationOptions={{ parentDepartmentId: [{ id: 10, name: "Engineering" }] }} />);

    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: vi.fn(),
    });
    fireEvent.click(screen.getByRole("combobox", { name: "Parent Department" }));

    expect(screen.queryByRole("option", { name: /Root/ })).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Engineering" })).toBeInTheDocument();
  });

  it("filters a dependent select by its selected parent and clears stale child values", () => {
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: vi.fn(),
    });
    const save = vi.fn();
    const dependentSchema = {
      entityName: "generic-dependent-select",
      idField: "id",
      fields: [
        {
          name: "groupCode",
          label: "Group",
          type: "select",
          options: [
            { label: "User Management", value: "USER_MANAGEMENT" },
            { label: "Course Management", value: "COURSE_MANAGEMENT" },
          ],
        },
        {
          name: "categoryCode",
          label: "Category",
          type: "select",
          options: [
            { label: "Users", value: "USERS", parentValue: "USER_MANAGEMENT" },
            { label: "Training Classes", value: "TRAINING_CLASSES", parentValue: "COURSE_MANAGEMENT" },
          ],
          optionsDependsOn: "groupCode",
        },
      ],
    };
    render(<FormModal open onClose={vi.fn()} schema={dependentSchema} onSubmit={save} />);

    fireEvent.click(screen.getByRole("combobox", { name: "Group" }));
    fireEvent.click(screen.getByRole("option", { name: "User Management" }));
    fireEvent.click(screen.getByRole("combobox", { name: "Category" }));
    expect(screen.getByRole("option", { name: "Users" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Training Classes" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: "Users" }));

    fireEvent.click(screen.getByRole("combobox", { name: "Group" }));
    fireEvent.click(screen.getByRole("option", { name: "Course Management" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(save).toHaveBeenCalledWith({ groupCode: "COURSE_MANAGEMENT", categoryCode: "" });
  });
});
