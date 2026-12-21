import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReportMedia } from "../../types/interview.types";
import { CandidateReplay } from "./CandidateReplay";

const video: ReportMedia = { kind: "VIDEO", url: "/api/v1/interviews/media/part1", mimeType: "video/webm", durationMs: null, sizeBytes: null, offsetMs: 0 };
const expiresAt = () => new Date(Date.now() + 60_000).toISOString();

describe("private interview replay", () => {
    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it("copies only the video playlist in order when the recording already includes sound", async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        vi.stubGlobal("navigator", { clipboard: { writeText } });
        const next = { ...video, url: "/api/v1/interviews/media/part2", offsetMs: 500 };
        const audio: ReportMedia = { ...video, kind: "AUDIO", url: "/api/v1/interviews/media/audio" };
        render(<CandidateReplay replay={{ expiresAt: expiresAt(), media: [audio, next, video] }} />);
        expect(writeText).not.toHaveBeenCalled();
        fireEvent.click(screen.getByText("Copy all private links"));
        await screen.findByText("Copied to clipboard.");
        expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/part1\nhttps?:.*part2$/));
    });

    it("offers a private bookmark if clipboard access fails", async () => {
        vi.stubGlobal("navigator", {});
        render(<CandidateReplay replay={{ expiresAt: expiresAt(), media: [video] }} />);
        fireEvent.click(screen.getByText("Copy private link"));
        expect(await screen.findByText("Open part 1")).toHaveAttribute("rel", "noreferrer");
    });

    it("removes the player and copy action when access expires", () => {
        vi.useFakeTimers();
        render(<CandidateReplay replay={{ expiresAt: expiresAt(), media: [video] }} />);
        expect(screen.getByLabelText("Recording of the interview")).toBeInTheDocument();
        act(() => vi.advanceTimersByTime(60_000));
        expect(screen.queryByLabelText("Recording of the interview")).toBeNull();
        expect(screen.queryByText("Copy private link")).toBeNull();
        expect(screen.getByText(/access has expired/)).toBeInTheDocument();
    });
});
