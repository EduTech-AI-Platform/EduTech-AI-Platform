import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { InterviewStage } from "./InterviewStage";

function media() {
    const audio = { enabled: true };
    const video = { enabled: true };
    return { audio, video, stream: { getAudioTracks: () => [audio], getVideoTracks: () => [video] } as unknown as MediaStream };
}

describe("call device controls", () => {
    it("mutes actual tracks and blocks submission when required recording is disabled", () => {
        const { audio, video, stream } = media();
        render(<InterviewStage stream={stream} disabled={false} onSend={vi.fn()} requireAudio requireVideo />);
        fireEvent.click(screen.getByRole("button", { name: "Mute microphone" }));
        expect(audio.enabled).toBe(false);
        expect(screen.getByRole("button", { name: "Submit answer" })).toBeDisabled();
        fireEvent.click(screen.getByRole("button", { name: "Unmute microphone" }));
        expect(audio.enabled).toBe(true);
        expect(screen.getByRole("button", { name: "Submit answer" })).toBeEnabled();
        fireEvent.click(screen.getByRole("button", { name: "Turn camera off" }));
        expect(video.enabled).toBe(false);
        expect(screen.getByRole("button", { name: "Submit answer" })).toBeDisabled();
    });
    it("keeps the microphone still during interviewer speech and animates only the candidate turn", () => {
        const props = { stream: media().stream, disabled: false, onSend: vi.fn(), level: .8 };
        const { rerender } = render(<InterviewStage {...props} activity="speaking"/>);
        expect(screen.getByRole("button", { name: "Mute microphone" })).toHaveStyle({ "--voice-scale": "1" });
        rerender(<InterviewStage {...props} activity="listening"/>);
        expect(screen.getByRole("button", { name: "Mute microphone" })).toHaveStyle({ "--voice-scale": "1.36" });
    });
    it("shows live input during interviewer speech and clears it when muted", () => {
        const props = { stream: media().stream, disabled: false, onSend: vi.fn(), level: .36 };
        const { rerender } = render(<InterviewStage {...props} activity="speaking"/>);
        const meter = screen.getByRole("meter", { name: "Microphone input level" });
        expect(meter).toHaveAttribute("aria-valuenow", "36");
        expect(meter).toHaveAttribute("aria-valuetext", "Speaking, 36% input level");
        fireEvent.click(screen.getByRole("button", { name: "Mute microphone" }));
        expect(meter).toHaveAttribute("aria-valuenow", "0");
        expect(screen.getByText("Muted")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Unmute microphone" }));
        rerender(<InterviewStage {...props} level={0} activity="listening"/>);
        expect(meter).toHaveAttribute("aria-valuetext", "No signal, 0% input level");
        rerender(<InterviewStage {...props} level={.95} activity="listening"/>);
        expect(meter).toHaveAttribute("aria-valuetext", "Loud, 95% input level");
        expect(screen.getByRole("button", { name: "Submit answer" })).toBeEnabled();
    });
    it("exits fullscreen before opening the leave confirmation", async () => {
        const leave = vi.fn();
        const exit = vi.fn(async () => undefined);
        Object.defineProperty(document, "fullscreenElement", { configurable: true, value: document.body });
        Object.defineProperty(document, "exitFullscreen", { configurable: true, value: exit });
        render(<InterviewStage disabled={false} onSend={vi.fn()} onLeave={leave}/>);
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Leave interview" })); });
        expect(exit).toHaveBeenCalledOnce();
        expect(leave).toHaveBeenCalledOnce();
        Object.defineProperty(document, "fullscreenElement", { configurable: true, value: null });
    });
    it("collapses self preview without stopping recording tracks", () => {
        const { video, stream } = media();
        render(<InterviewStage stream={stream} disabled={false} onSend={vi.fn()} />);
        fireEvent.click(screen.getByRole("button", { name: "Minimize camera preview" }));
        expect(video.enabled).toBe(true);
        expect(screen.queryByLabelText("Your camera")).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Expand camera preview" }));
        expect(screen.getByLabelText("Your camera")).toBeInTheDocument();
    });
});
