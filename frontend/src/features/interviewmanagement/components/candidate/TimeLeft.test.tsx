import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TimeLeft } from "./TimeLeft";

const NOW = new Date("2026-12-10T09:00:00Z");

describe("TimeLeft", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(NOW);
    });
    afterEach(() => vi.useRealTimers());

    it("shows nothing when the interview has no time limit", () => {
        render(<TimeLeft endsAt={null} />);
        expect(screen.queryByRole("timer")).not.toBeInTheDocument();
    });

    it("counts down every second", () => {
        render(<TimeLeft endsAt="2026-12-10T09:30:00Z" />);
        expect(screen.getByRole("timer")).toHaveTextContent("Time left 30:00");

        act(() => { vi.advanceTimersByTime(65_000); });

        expect(screen.getByRole("timer")).toHaveTextContent("Time left 28:55");
    });

    it("tells the candidate to finish the answer once the time is up", () => {
        render(<TimeLeft endsAt="2026-12-10T09:00:02Z" />);

        act(() => { vi.advanceTimersByTime(3_000); });

        expect(screen.getByRole("timer")).toHaveTextContent("Time is up. Finish your answer and send it.");
    });
});
