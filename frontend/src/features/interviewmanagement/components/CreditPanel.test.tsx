import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Credit } from "../types/interview.types";
import { CreditPanel } from "./CreditPanel";

const CREDIT: Credit = {
    enforced: true,
    balanceUsd: 4.5,
    grantedUsd: 5,
    spentUsd: 0.5,
    recentGrants: [{ amountUsd: 5, note: "Term 1", grantedBy: 1, at: "2026-12-10T09:00:00Z" }],
    spending: [{ purpose: "SPEECH", costUsd: 0.4, calls: 5 }, { purpose: "QUESTION", costUsd: 0.1, calls: 4 }],
};

describe("CreditPanel", () => {
    it("shows what is left, what was given and spent, and what the money went to", () => {
        render(<CreditPanel credit={CREDIT} />);

        expect(screen.getByLabelText("Credit left")).toHaveTextContent("$4.50");
        expect(screen.getAllByText("$5.00").length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText(/Voice that reads the questions/)).toBeInTheDocument();
        expect(screen.getByText(/Questions on the system keys/)).toBeInTheDocument();
        expect(screen.getByText(/Term 1/)).toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("identifies provider spending and explains pending video reservations", () => {
        render(<CreditPanel credit={{ ...CREDIT, spending: [{ purpose: "ELEVENLABS", costUsd: 1, calls: 1 }, { purpose: "SIMLI", costUsd: 2, calls: 1 }] }} />);
        expect(screen.getByText(/ElevenLabs voice/)).toBeInTheDocument();
        expect(screen.getByText(/Simli video avatar/)).toBeInTheDocument();
        expect(screen.getByText(/provider confirms billed usage/)).toBeInTheDocument();
    });

    it("shows available and reserved funds separately", () => {
        render(<CreditPanel credit={{ ...CREDIT, availableUsd: 2, reservedUsd: 2.5 }} />);
        expect(screen.getByLabelText("Credit available")).toHaveTextContent("$2.00");
        expect(screen.getByLabelText("Credit reserved")).toHaveTextContent("$2.50");
    });

    it("warns when there is no credit left, because nothing new can be started", () => {
        render(<CreditPanel credit={{ ...CREDIT, balanceUsd: -0.02, spentUsd: 5.02 }} />);

        expect(screen.getByText("You have no credit left")).toBeInTheDocument();
        expect(screen.getByLabelText("Credit left")).toHaveTextContent("-$0.02");
    });

    it("says when the server does not enforce credit and does not warn", () => {
        render(<CreditPanel credit={{ ...CREDIT, enforced: false, balanceUsd: 0 }} />);

        expect(screen.getByText(/not enforced on this server/)).toBeInTheDocument();
        expect(screen.queryByText("You have no credit left")).not.toBeInTheDocument();
    });
});
