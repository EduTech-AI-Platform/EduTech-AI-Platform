import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RecordingDeletePanel } from "./RecordingDeletePanel";

describe("RecordingDeletePanel", () => {
    it("asks before deleting and does nothing when the interviewer keeps the recording", () => {
        const onDelete = vi.fn();
        render(<RecordingDeletePanel busy={false} onDelete={onDelete} />);

        fireEvent.click(screen.getByRole("button", { name: /Delete the recording/ }));
        expect(onDelete).not.toHaveBeenCalled();
        expect(screen.getByText(/The transcript and the report stay/)).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Keep it" }));

        expect(onDelete).not.toHaveBeenCalled();
        expect(screen.getByRole("button", { name: /Delete the recording/ })).toBeInTheDocument();
    });

    it("deletes only after the second confirmation", () => {
        const onDelete = vi.fn();
        render(<RecordingDeletePanel busy={false} onDelete={onDelete} />);

        fireEvent.click(screen.getByRole("button", { name: /Delete the recording/ }));
        fireEvent.click(screen.getByRole("button", { name: "Yes, delete it" }));

        expect(onDelete).toHaveBeenCalledTimes(1);
    });

    it("cannot be pressed twice while the deletion is running", () => {
        render(<RecordingDeletePanel busy onDelete={vi.fn()} />);

        fireEvent.click(screen.getByRole("button", { name: /Delete the recording/ }));

        expect(screen.getByRole("button", { name: "Yes, delete it" })).toBeDisabled();
    });
});
