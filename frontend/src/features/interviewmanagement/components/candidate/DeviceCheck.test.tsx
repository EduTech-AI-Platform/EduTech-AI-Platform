import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ConsentItem } from "../../types/interview.types";
import { DeviceCheck } from "./DeviceCheck";

const ITEMS: ConsentItem[] = [
    { code: "RECORD_AUDIO", text: "My voice is recorded and kept for up to 90 days." },
    { code: "AGREEMENT", text: "I will not use notes or another person." },
];

function check(overrides: Partial<Parameters<typeof DeviceCheck>[0]> = {}) {
    const props = {
        title: "Java backend developer",
        description: "Check your devices.",
        startLabel: "Start the interview",
        phase: "ready" as const,
        stream: null,
        showCamera: true,
        items: ITEMS,
        agreed: [] as never[],
        alreadyAgreed: false,
        busy: false,
        problem: null,
        onAgree: vi.fn(),
        onAllow: vi.fn(),
        onStart: vi.fn(),
        ...overrides,
    };
    render(<DeviceCheck {...props} />);
    return props;
}

describe("DeviceCheck", () => {
    it("shows one box for each item and keeps the start button off until every one is ticked", () => {
        check({ agreed: ["RECORD_AUDIO"] });

        expect(screen.getAllByRole("checkbox")).toHaveLength(2);
        expect(screen.getByRole("button", { name: "Start the interview" })).toBeDisabled();
    });

    it("lets the candidate start once every item was ticked", () => {
        const props = check({ agreed: ["RECORD_AUDIO", "AGREEMENT"] });

        fireEvent.click(screen.getByRole("button", { name: "Start the interview" }));

        expect(props.onStart).toHaveBeenCalledTimes(1);
    });

    it("tells which item was ticked", () => {
        const props = check();

        fireEvent.click(screen.getByRole("checkbox", { name: ITEMS[1].text }));

        expect(props.onAgree).toHaveBeenCalledWith("AGREEMENT", true);
    });

    it("does not ask again for what was already agreed to", () => {
        check({ alreadyAgreed: true });

        expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Start the interview" })).toBeEnabled();
    });

    it("asks only for the microphone and shows no camera when the policy does not record the video", () => {
        check({ showCamera: false, phase: "idle", items: [] });

        expect(screen.queryByLabelText("Your camera")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Allow microphone" })).toBeInTheDocument();
    });
});
