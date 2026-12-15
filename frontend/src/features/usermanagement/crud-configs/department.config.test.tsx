import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FormModal } from "@/shared/components/datatable/modal/form/FormModal";
import { entityConfig } from "./department.config";

vi.mock("@/features/usermanagement/api", () => ({ departmentApi: {}, locationApi: {}, userApi: {} }));

describe("department form", () => {
  it("creates a root department with Status on by default", () => {
    const save = vi.fn();
    render(<FormModal open onClose={vi.fn()} schema={entityConfig.schema} onSubmit={save} />);
    expect(screen.getByRole("switch", { name: "Status" })).toBeChecked();
    fireEvent.change(screen.getByLabelText("Code"), { target: { value: "ROOT" } });
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Root department" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ isActive: true, parentDepartmentId: null }));
  });

  it("preserves inactive Status when editing", () => {
    render(<FormModal open onClose={vi.fn()} schema={entityConfig.schema}
      initial={{ id: 12, code: "ROOT", name: "Root department", isActive: false }} onSubmit={vi.fn()} />);
    expect(screen.getByRole("switch", { name: "Status" })).not.toBeChecked();
  });
});
