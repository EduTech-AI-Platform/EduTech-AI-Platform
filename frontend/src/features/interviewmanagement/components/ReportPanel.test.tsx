import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { InterviewReport } from "../types/interview.types";
import { REPORT } from "./fixtures";
import { ReportPanel } from "./ReportPanel";

function reportWith(change: Partial<InterviewReport>): InterviewReport {
    return { ...REPORT, ...change };
}

describe("ReportPanel", () => {
    it("shows the summary, the strengths, the concerns and the notes of the system", () => {
        render(<ReportPanel report={REPORT} />);

        expect(screen.getByText("Solid fundamentals with room to explain trade-offs.")).toBeInTheDocument();
        expect(screen.getByText("Measures before changing anything")).toBeInTheDocument();
        expect(screen.getByText("Little detail on caching")).toBeInTheDocument();
        expect(screen.getByText("The recording expired, so the report uses the transcript only.")).toBeInTheDocument();
    });

    it("says there is no score yet while the report waits for a decision", () => {
        render(<ReportPanel report={REPORT} />);

        expect(screen.getByText("No score yet")).toBeInTheDocument();
        expect(screen.getByText(/Nothing is decided until the creator of the interview approves or rejects it/)).toBeInTheDocument();
    });

    it("shows the score and the rank once a person approved", () => {
        render(<ReportPanel report={reportWith({ status: "APPROVED", score100: 72, rank: "B" })} />);

        expect(screen.getByText("72")).toBeInTheDocument();
        expect(screen.getByText("Score (out of 100)")).toBeInTheDocument();
        expect(screen.getByText("Rank B")).toBeInTheDocument();
        expect(screen.getByText(/A person approved this report/)).toBeInTheDocument();
    });

    it("shows a shared demonstrated level for targeted interviews instead of a score rank", () => {
        const ai = { ...REPORT.ai!, criteria: REPORT.ai!.criteria.map(item => ({ ...item, demonstratedLevel: "FRESHER" as const })) };
        render(<ReportPanel targeted report={reportWith({ ai, status: "APPROVED", score100: 65, rank: "Experienced" })} />);
        expect(screen.getByText("Demonstrated level · Fresher")).toBeInTheDocument();
        expect(screen.queryByText(/Experienced/)).not.toBeInTheDocument();
    });

    it("tells the creator that the system approved on its own and that it can be reopened", () => {
        render(<ReportPanel report={reportWith({ status: "APPROVED", autoApproved: true, score100: 88, rank: "A" })} />);

        expect(screen.getByText(/The system approved this report on its own/)).toBeInTheDocument();
    });

    it("shows the reviewer's edit instead of the AI proposal when there is one", () => {
        const edited = { ...REPORT.ai!, summary: "Edited by the reviewer." };

        render(<ReportPanel report={reportWith({ review: edited })} />);

        expect(screen.getByText("Edited by the reviewer.")).toBeInTheDocument();
        expect(screen.queryByText("Solid fundamentals with room to explain trade-offs.")).toBeNull();
    });

    it("shows nothing when there is no report yet", () => {
        const { container } = render(<ReportPanel report={reportWith({ ai: null, review: null })} />);

        expect(container).toBeEmptyDOMElement();
    });
});
