import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ReopenPanel, ReviewPanel } from "./ReviewPanel";

describe("ReviewPanel", () => {
    it("approves with one click", () => {
        const onApprove = vi.fn();
        render(<ReviewPanel busy={false} onApprove={onApprove} onReject={vi.fn()} />);

        fireEvent.click(screen.getByRole("button", { name: /Approve/ }));

        expect(onApprove).toHaveBeenCalledTimes(1);
    });

    it("will not reject without a reason and sends the trimmed reason when there is one", () => {
        const onReject = vi.fn();
        render(<ReviewPanel busy={false} onApprove={vi.fn()} onReject={onReject} />);
        const reject = screen.getByRole("button", { name: /Reject/ });
        expect(reject).toBeDisabled();

        fireEvent.change(screen.getByLabelText("Reason for rejecting"), { target: { value: "   " } });
        expect(reject).toBeDisabled();
        fireEvent.change(screen.getByLabelText("Reason for rejecting"), { target: { value: "  Answers were off topic  " } });
        fireEvent.click(reject);

        expect(onReject).toHaveBeenCalledWith("Answers were off topic");
    });

    it("stops both decisions while one is being saved", () => {
        render(<ReviewPanel busy onApprove={vi.fn()} onReject={vi.fn()} />);

        expect(screen.getByRole("button", { name: /Approve/ })).toBeDisabled();
        expect(screen.getByRole("button", { name: /Reject/ })).toBeDisabled();
    });
});

describe("ReopenPanel", () => {
    it("explains why it is offered and reopens on click", () => {
        const onReopen = vi.fn();
        render(<ReopenPanel busy={false} onReopen={onReopen} />);

        expect(screen.getByText(/the AI raised no concern/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: /Reopen for review/ }));

        expect(onReopen).toHaveBeenCalledTimes(1);
    });
});
