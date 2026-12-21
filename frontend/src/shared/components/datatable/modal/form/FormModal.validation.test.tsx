import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FormModal } from "./FormModal";
const schema = { entityName: "skill", idField: "id", fields: [
  { name: "code", label: "Code", type: "text", validation: { required: true, maxLength: 5 } },
  { name: "name", label: "Name", type: "text", validation: { required: true, maxLength: 100 } },
] };
describe("Opt-in form preflight", () => {
  it("blocks invalid create, focuses the first error and submits corrected values", async () => {
    const save = vi.fn();
    render(<FormModal open onClose={vi.fn()} schema={schema} onSubmit={save} />);
    fireEvent.change(screen.getByLabelText("Code"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Code")).toHaveAttribute("aria-invalid", "true");
    await waitFor(() => expect(screen.getByLabelText("Code")).toHaveFocus());
    fireEvent.change(screen.getByLabelText("Code"), { target: { value: "JAVA" } });
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Java" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(save).toHaveBeenCalledWith({ code: "JAVA", name: "Java" });
  });
  it("validates editing too and clears stale backend errors when fields change", async () => {
    const save = vi.fn();
    const initial = { code: "JAVA", name: "Java" };
    const { rerender } = render(<FormModal open onClose={vi.fn()} schema={schema} initial={initial} fieldErrors={{ code: ["Already used"] }} onSubmit={save} />);
    expect(screen.getByLabelText("Code")).toHaveAttribute("aria-invalid", "true");
    fireEvent.change(screen.getByLabelText("Code"), { target: { value: "JS" } });
    expect(screen.getByLabelText("Code")).toHaveAttribute("aria-invalid", "false");
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: " " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(save).not.toHaveBeenCalled();
    rerender(<FormModal open onClose={vi.fn()} schema={schema} initial={initial} onSubmit={save} isSubmitting />);
    expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Saving..." }));
    expect(save).not.toHaveBeenCalled();
  });
  it("does not impose rules on forms from modules that did not opt in", () => {
    const save = vi.fn();
    render(<FormModal open onClose={vi.fn()} schema={{ ...schema, fields: schema.fields.map(field => ({ name: field.name, label: field.label, type: field.type })) }} onSubmit={save} />);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(save).toHaveBeenCalledWith({ code: "", name: "" });
  });
});
