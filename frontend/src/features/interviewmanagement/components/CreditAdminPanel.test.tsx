import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CreditAdminPanel } from "./CreditAdminPanel";

describe("CreditAdminPanel", () => {
    it("lists every interviewer with what is left", () => {
        render(<CreditAdminPanel busy={false} onGrant={vi.fn()} balances={[
            { userId: 7, grantedUsd: 10, spentUsd: 2.5, balanceUsd: 7.5 },
            { userId: 8, grantedUsd: 1, spentUsd: 1.2, balanceUsd: -0.2 },
        ]} />);

        expect(screen.getByText("$7.50")).toBeInTheDocument();
        expect(screen.getByText("-$0.20")).toBeInTheDocument();
    });

    it("gives credit only with a user and a non-zero amount", async () => {
        const onGrant = vi.fn().mockResolvedValue(undefined);
        render(<CreditAdminPanel busy={false} onGrant={onGrant} balances={[]} />);
        const give = screen.getByRole("button", { name: "Give credit" });
        expect(give).toBeDisabled();

        fireEvent.change(screen.getByLabelText("User id"), { target: { value: "7" } });
        fireEvent.change(screen.getByLabelText("Amount (USD)"), { target: { value: "0" } });
        expect(give).toBeDisabled();
        fireEvent.change(screen.getByLabelText("Amount (USD)"), { target: { value: "12.5" } });
        fireEvent.change(screen.getByLabelText("Note"), { target: { value: " Term 1 " } });
        expect(give).toBeEnabled();
        fireEvent.click(give);

        await waitFor(() => expect(onGrant).toHaveBeenCalledWith(7, 12.5, "Term 1"));
        await waitFor(() => expect(screen.getByLabelText("Amount (USD)")).toHaveValue(""));
    });

    it("takes credit back with a negative amount", () => {
        const onGrant = vi.fn().mockResolvedValue(undefined);
        render(<CreditAdminPanel busy={false} onGrant={onGrant} balances={[]} />);

        fireEvent.change(screen.getByLabelText("User id"), { target: { value: "7" } });
        fireEvent.change(screen.getByLabelText("Amount (USD)"), { target: { value: "-3" } });
        fireEvent.click(screen.getByRole("button", { name: "Give credit" }));

        expect(onGrant).toHaveBeenCalledWith(7, -3, "");
    });
});
