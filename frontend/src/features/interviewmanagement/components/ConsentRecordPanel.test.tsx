import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ConsentRecordPanel } from "./ConsentRecordPanel";

describe("ConsentRecordPanel", () => {
    it("shows each item word for word with the time it was agreed to", () => {
        render(<ConsentRecordPanel consents={[
            { code: "RECORD_AUDIO", text: "My voice is recorded and kept for up to 90 days.", givenAt: "2026-12-10T09:30:00Z" },
            { code: "AGREEMENT", text: "I will not use notes.", givenAt: "2026-12-10T09:30:00Z" },
        ]} />);

        expect(screen.getByText("My voice is recorded and kept for up to 90 days.")).toBeInTheDocument();
        expect(screen.getByText("I will not use notes.")).toBeInTheDocument();
        expect(screen.getAllByText(/Agreed on/)).toHaveLength(2);
    });

    it("says so when nothing was agreed to", () => {
        render(<ConsentRecordPanel consents={[]} />);

        expect(screen.getByText(/did not agree to anything/)).toBeInTheDocument();
    });
});
