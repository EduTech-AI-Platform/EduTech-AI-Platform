import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { QUOTE, REPORT } from "./fixtures";
import { ScorecardPanel } from "./ScorecardPanel";

describe("ScorecardPanel", () => {
    it("shows each criterion with its name from the rubric, its score out of the maximum, its level and its reasoning", () => {
        render(<ScorecardPanel report={REPORT} selected={null} onSelect={vi.fn()} />);

        const technical = within(screen.getByTestId("criterion-TECH"));
        expect(technical.getByText("Technical accuracy")).toBeInTheDocument();
        expect(technical.getByText("4/5")).toBeInTheDocument();
        expect(technical.getByText(/Good/)).toBeInTheDocument();
        expect(technical.getByText("Measures before optimising.")).toBeInTheDocument();
        expect(within(screen.getByTestId("criterion-COMM")).getByText("3/5")).toBeInTheDocument();
    });

    it("names the rubric and its version", () => {
        render(<ScorecardPanel report={REPORT} selected={null} onSelect={vi.fn()} />);

        expect(screen.getByText(/Backend developer, junior/)).toBeInTheDocument();
        expect(screen.getByText(/version 2/)).toBeInTheDocument();
    });

    it("sends the quote when the reviewer clicks it and shows where in the interview it was said", () => {
        const onSelect = vi.fn();
        render(<ScorecardPanel report={REPORT} selected={null} onSelect={onSelect} />);

        fireEvent.click(screen.getByRole("button", { name: new RegExp(QUOTE) }));

        expect(onSelect).toHaveBeenCalledWith({ quote: QUOTE });
        expect(screen.getByText("1:35")).toBeInTheDocument();
    });

    it("marks the selected quote as pressed", () => {
        render(<ScorecardPanel report={REPORT} selected={{ quote: QUOTE }} onSelect={vi.fn()} />);

        expect(screen.getByRole("button", { name: new RegExp(QUOTE) })).toHaveAttribute("aria-pressed", "true");
    });

    it("falls back to the criterion key when the rubric copy is missing", () => {
        render(<ScorecardPanel report={{ ...REPORT, rubric: null }} selected={null} onSelect={vi.fn()} />);

        expect(within(screen.getByTestId("criterion-TECH")).getByText("TECH")).toBeInTheDocument();
        expect(within(screen.getByTestId("criterion-TECH")).getByText("4")).toBeInTheDocument();
    });
});

it("shows the fixed target separately from achieved performance bands", () => {
    const report = { ...REPORT, rubric: { ...REPORT.rubric!, criteria: REPORT.rubric!.criteria.map(item => ({ ...item, targetLevel: "INTERN" as const })) } };
    render(<ScorecardPanel report={report} selected={null} onSelect={vi.fn()} />);
    expect(within(screen.getByTestId("criterion-TECH")).getByText("Target competence: Intern")).toBeInTheDocument();
    expect(within(screen.getByTestId("criterion-TECH")).getByText(/Good/)).toBeInTheDocument();
});

it("keeps missing evidence distinct from zero and shows the level demonstrated with assistance", () => {
    const ai = REPORT.ai!;
    const report = { ...REPORT, ai: { ...ai, criteria: [
        { ...ai.criteria[0], demonstratedLevel: "MIDDLE" as const, assistance: "HINTED" as const },
        { ...ai.criteria[1], score: null, levelLabel: null, assistance: "INSUFFICIENT_EVIDENCE" as const },
    ] } };
    render(<ScorecardPanel report={report} selected={null} onSelect={vi.fn()} />);
    expect(screen.getByText("Demonstrated: Middle")).toBeInTheDocument();
    expect(screen.getByText(/With a hint/)).toBeInTheDocument();
    expect(screen.getByText("Needs review")).toBeInTheDocument();
    expect(screen.queryByText("0/5")).not.toBeInTheDocument();
});
