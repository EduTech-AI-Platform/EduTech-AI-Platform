import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { FormPageScaffold } from "./FormPageScaffold";

vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: ReactNode; }) => <main>{children}</main> }));

describe("FormPageScaffold", () => {
  it("keeps one title and action group outside the scrollable fields with a valid submit target", () => {
    const save = vi.fn(event => event.preventDefault());
    const cancel = vi.fn();
    const { container } = render(<FormPageScaffold title="Create user" formId="create-user" onSubmit={save}
      actions={<><button type="button" onClick={cancel}>Cancel</button><button type="submit" form="create-user">Save</button></>}>
      <label>Email<input required type="email" /></label>
    </FormPageScaffold>);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole("group", { name: "Form actions" })).toHaveLength(1);
    const form = container.querySelector("form")!;
    const submit = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
    expect(submit.form).toBe(form);
    expect(container.querySelector(".app-form-body")).not.toContainElement(submit);
    fireEvent.click(submit);
    expect(save).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "test@example.com" } });
    fireEvent.click(submit);
    expect(save).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(cancel).toHaveBeenCalledOnce();
    expect(save).toHaveBeenCalledTimes(1);
    expect(container.querySelectorAll("form form")).toHaveLength(0);
  });

  it("retains pending state and submits through the native form path", () => {
    const save = vi.fn(event => event.preventDefault());
    const { container } = render(<FormPageScaffold title="Edit user" formId="edit-user" onSubmit={save}
      actions={<button type="submit" form="edit-user" disabled>Saving...</button>}><input aria-label="Name" /></FormPageScaffold>);
    fireEvent.click(screen.getByRole("button", { name: "Saving..." }));
    expect(save).not.toHaveBeenCalled();
    fireEvent.submit(container.querySelector("form")!);
    expect(save).toHaveBeenCalledOnce();
  });
});
