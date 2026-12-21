import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LocationModal } from "./LocationModal";

describe("Location form frame", () => {
  it("keeps header and actions outside the scroll body and preserves validation", async () => {
    const submit = vi.fn().mockResolvedValue(undefined);
    render(<LocationModal open onOpenChange={vi.fn()} onSubmit={submit} />);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveClass("app-form-dialog", "um-form");
    const save = screen.getByRole("button", { name: "Create Location" });
    expect(dialog.querySelector(".app-form-body")).not.toContainElement(save);
    fireEvent.click(save);
    expect(submit).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Location Code/), { target: { value: "HCM" } });
    fireEvent.change(screen.getByLabelText(/Location Name/), { target: { value: "Ho Chi Minh" } });
    fireEvent.click(save);
    await waitFor(() => expect(submit).toHaveBeenCalledWith(expect.objectContaining({ locationCode: "HCM", locationName: "Ho Chi Minh" })));
    expect(dialog.querySelectorAll("form form")).toHaveLength(0);
  });
});
