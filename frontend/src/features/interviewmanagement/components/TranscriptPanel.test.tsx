import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { QUOTE, REPORT } from "./fixtures";
import { TranscriptPanel } from "./TranscriptPanel";

const SEGMENTS = REPORT.transcript ?? [];

describe("TranscriptPanel", () => {
    it("shows every segment in order with the time it started", () => {
        render(<TranscriptPanel segments={SEGMENTS} />);

        expect(screen.getByText("How would you speed up a slow query?")).toBeInTheDocument();
        expect(screen.getByText("What about caching?")).toBeInTheDocument();
        expect(screen.getAllByRole("listitem")).toHaveLength(SEGMENTS.length);
        expect(screen.getAllByText("0:05")).toHaveLength(2);
        expect(screen.getByText("1:36")).toBeInTheDocument();
    });

    it("gives every segment an anchor the scorecard can scroll to", () => {
        const { container } = render(<TranscriptPanel segments={SEGMENTS} />);

        expect(container.querySelector("#segment-0")).not.toBeNull();
        expect(container.querySelector("#segment-2")).not.toBeNull();
    });

    it("highlights exactly the quoted words inside the candidate's answer", () => {
        const { container } = render(<TranscriptPanel segments={SEGMENTS} selected={{ quote: QUOTE }} />);

        const marked = container.querySelector("mark");
        expect(marked?.textContent).toBe(QUOTE);
        expect(container.querySelector("#segment-1")?.className).toContain("ring-2");
        expect(container.querySelector("#segment-0")?.className).not.toContain("ring-2");
    });

    it("never highlights words the interviewer said", () => {
        const { container } = render(<TranscriptPanel segments={SEGMENTS} selected={{ quote: "slow query" }} />);

        expect(container.querySelector("mark")).toBeNull();
    });

    it("shows the whole answer when the quote cannot be found word for word", () => {
        const { container } = render(<TranscriptPanel segments={SEGMENTS} selected={{ quote: "words nobody said" }} />);

        expect(container.querySelector("mark")).toBeNull();
        expect(screen.getByText(/Honestly,/)).toBeInTheDocument();
    });

    it("says so when there is no transcript", () => {
        render(<TranscriptPanel segments={[]} />);

        expect(screen.getByText("There is no transcript yet.")).toBeInTheDocument();
    });
});
