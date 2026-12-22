import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReportMedia } from "../types/interview.types";
import { chooseTrack } from "../utils/playback";
import { RecordingPlayer } from "./RecordingPlayer";

const AUDIO: ReportMedia = { kind: "AUDIO", url: "/api/v1/interviews/media/s/AUDIO?exp=1&sig=a", mimeType: "audio/webm", durationMs: 1000, sizeBytes: 10, offsetMs: 500 };
const VIDEO: ReportMedia = { kind: "VIDEO", url: "/api/v1/interviews/media/s/VIDEO?exp=1&sig=v", mimeType: "video/webm", durationMs: 1000, sizeBytes: 90, offsetMs: 700 };

describe("RecordingPlayer", () => {
    beforeEach(() => vi.stubEnv("VITE_API_URL", ""));
    afterEach(() => vi.unstubAllEnvs());
    it("plays the video when there is one and the audio when there is only that", () => {
        expect(chooseTrack([AUDIO, VIDEO])).toBe(VIDEO);
        expect(chooseTrack([AUDIO])).toBe(AUDIO);
        expect(chooseTrack([])).toBeNull();
    });

    it("says so when there is nothing to play", () => {
        render(<RecordingPlayer media={[]} seek={null} onPosition={vi.fn()} />);

        expect(screen.getByText("There is no recording of this interview.")).toBeInTheDocument();
    });

    it("reports the position in the time of the transcript", () => {
        const onPosition = vi.fn();
        render(<RecordingPlayer media={[VIDEO]} seek={null} onPosition={onPosition} />);
        const player = screen.getByLabelText("Recording of the interview") as HTMLVideoElement;

        Object.defineProperty(player, "currentTime", { configurable: true, writable: true, value: 12 });
        fireEvent.timeUpdate(player);

        expect(onPosition).toHaveBeenCalledWith(12700);
    });

    it("jumps to the place of a line of the transcript, allowing for the offset of the track", () => {
        const { rerender } = render(<RecordingPlayer media={[VIDEO]} seek={null} onPosition={vi.fn()} />);
        const player = screen.getByLabelText("Recording of the interview") as HTMLVideoElement;
        expect(player.preload).toBe("none");
        Object.defineProperty(player, "currentTime", { configurable: true, writable: true, value: 0 });

        rerender(<RecordingPlayer media={[VIDEO]} seek={{ milliseconds: 20700, nonce: 1 }} onPosition={vi.fn()} />);

        expect(player.preload).toBe("metadata");
        expect(player.currentTime).toBe(20);
    });

    it("selects the resumed container for a transcript seek and advances between parts", () => {
        const second = { ...VIDEO, url: "/part-two", offsetMs: 10700 };
        const media = [VIDEO, second];
        const { rerender } = render(<RecordingPlayer media={media} seek={null} onPosition={vi.fn()} />);
        expect(screen.getByLabelText("Recording of the interview")).toHaveAttribute("src", VIDEO.url);
        fireEvent.ended(screen.getByLabelText("Recording of the interview"));
        expect(screen.getByLabelText("Recording of the interview")).toHaveAttribute("src", second.url);
        rerender(<RecordingPlayer media={media} seek={{ milliseconds: 20700, nonce: 1 }} onPosition={vi.fn()} />);
        const player = screen.getByLabelText("Recording of the interview") as HTMLVideoElement;
        expect(player.currentTime).toBe(10);
        fireEvent.change(screen.getByLabelText("Recording part"), { target: { value: VIDEO.url } });
        expect(screen.getByLabelText("Recording of the interview")).toHaveAttribute("src", VIDEO.url);
    });

    it("uses the recorded duration without forcing the browser to fetch the tail", () => {
        render(<RecordingPlayer media={[VIDEO]} seek={null} onPosition={vi.fn()} />);
        const player = screen.getByLabelText("Recording of the interview") as HTMLVideoElement;
        Object.defineProperty(player, "duration", { configurable: true, value: Infinity });
        expect(player.preload).toBe("none");
        Object.defineProperty(player, "currentTime", { configurable: true, writable: true, value: 0 });

        fireEvent.loadedMetadata(player);
        expect(player.currentTime).toBe(0);
        const slider = screen.getByRole("slider", { name: "Seek recording" });
        expect(slider).toHaveAttribute("max", "1");
        fireEvent.change(slider, { target: { value: "0.5" } });
        expect(player.currentTime).toBe(0.5);
    });
});
