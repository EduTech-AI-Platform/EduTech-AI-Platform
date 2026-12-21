import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { AiUsage } from "../types/interview.types";
import { AiUsagePanel } from "./AiUsagePanel";

const COMPLETE: AiUsage = {
    calls: [
        { purpose: "QUESTION", providerCode: "GEMINI", modelCode: "gemini-3.5-flash-lite", inputTokens: 900, outputTokens: 40, costUsd: 0.00037, createdAt: "2026-12-09T09:10:00Z" },
        { purpose: "EVALUATION", providerCode: "GEMINI", modelCode: "gemini-3.5-flash-lite", inputTokens: 7500, outputTokens: 1200, costUsd: 0.00525, createdAt: "2026-12-09T09:20:00Z" },
    ],
    callCount: 2,
    inputTokens: 8400,
    outputTokens: 1240,
    costUsd: 0.00562,
    complete: true,
};

describe("AiUsagePanel", () => {
    it("shows the number of calls, the tokens split in and out, and the cost", () => {
        render(<AiUsagePanel usage={COMPLETE} />);

        expect(screen.getByText("AI calls").nextElementSibling).toHaveTextContent("2");
        expect(screen.getByText("Tokens").nextElementSibling).toHaveTextContent("9,640");
        expect(screen.getByText("8,400 in · 1,240 out")).toBeInTheDocument();
        expect(screen.getByText("Provider cost").nextElementSibling).toHaveTextContent("$0.00562");
        expect(screen.queryByRole("note")).toBeNull();
    });

    it("lists every call with what it was for, the model and its own tokens and cost", () => {
        render(<AiUsagePanel usage={COMPLETE} />);

        const rows = screen.getAllByRole("row").slice(1);
        expect(rows).toHaveLength(2);
        expect(within(rows[0]).getByText("Question")).toBeInTheDocument();
        expect(within(rows[0]).getByText("gemini-3.5-flash-lite")).toBeInTheDocument();
        expect(within(rows[0]).getByText("900")).toBeInTheDocument();
        expect(within(rows[0]).getByText("$0.00037")).toBeInTheDocument();
        expect(within(rows[1]).getByText("Report")).toBeInTheDocument();
        expect(within(rows[1]).getByText("7,500")).toBeInTheDocument();
    });

    it("shows a dash instead of zero when a count or a cost is unknown and warns that the totals are partial", () => {
        const partial: AiUsage = {
            ...COMPLETE,
            calls: [{ ...COMPLETE.calls[0], inputTokens: null, outputTokens: null, costUsd: null }],
            callCount: 1,
            inputTokens: 0,
            outputTokens: 0,
            costUsd: 0,
            complete: false,
        };

        render(<AiUsagePanel usage={partial} />);

        const row = screen.getAllByRole("row")[1];
        expect(within(row).getAllByText("-")).toHaveLength(3);
        expect(screen.getByRole("note")).toHaveTextContent(/only add what is known/);
    });

    it("explains when no call was made yet instead of showing an empty table", () => {
        render(<AiUsagePanel usage={{ calls: [], callCount: 0, inputTokens: 0, outputTokens: 0, costUsd: 0, complete: true }} />);

        expect(screen.getByText(/No AI call yet/)).toBeInTheDocument();
        expect(screen.queryByRole("table")).toBeNull();
    });
});
