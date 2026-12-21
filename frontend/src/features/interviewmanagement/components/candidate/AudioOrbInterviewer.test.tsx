import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createOrbSignal } from "../../utils/audioOrbVoiceDriver";
import { AudioOrbInterviewer } from "./AudioOrbInterviewer";

const frames = new Map<number, FrameRequestCallback>();
let frameId = 0;
let reduced = false;
const disconnect = vi.fn();
const gradient = { addColorStop: vi.fn() };
const context = { clearRect: vi.fn(), createRadialGradient: vi.fn(() => gradient), createLinearGradient: vi.fn(() => gradient), fillRect: vi.fn(), beginPath: vi.fn(), arc: vi.fn(), stroke: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), closePath: vi.fn(), fill: vi.fn(), setTransform: vi.fn() };
function step(now: number) { const handlers = [...frames.values()]; frames.clear(); act(() => handlers.forEach(handler => handler(now))); }
function session() { return { phase: "ready" as const, energyRef: { current: createOrbSignal() } }; }
beforeEach(() => {
    vi.clearAllMocks(); frames.clear(); frameId = 0; reduced = false;
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as CanvasRenderingContext2D);
    vi.stubGlobal("requestAnimationFrame", vi.fn((callback: FrameRequestCallback) => { const id = ++frameId; frames.set(id, callback); return id; }));
    vi.stubGlobal("cancelAnimationFrame", vi.fn((id: number) => frames.delete(id)));
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: reduced, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
    vi.stubGlobal("ResizeObserver", class { observe = vi.fn(); disconnect = disconnect; });
    Object.defineProperty(window, "devicePixelRatio", { configurable: true, value: 3 });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
describe("audio interviewer orb", () => {
    it("keeps idle still, caps canvas pixels, and creates no video or avatar stream", () => {
        const { unmount } = render(<AudioOrbInterviewer activity="listening" session={session()}/>);
        expect(screen.getByLabelText("Audio interviewer")).toHaveAttribute("data-orb-activity", "listening");
        expect(document.querySelector("canvas")?.width).toBe(540);
        expect(document.querySelector("video")).toBeNull();
        expect(requestAnimationFrame).not.toHaveBeenCalled();
        unmount(); expect(disconnect).toHaveBeenCalledOnce();
    });
    it("renders real signal changes at no more than thirty frames per second and decays back to still", () => {
        const audio = session(); audio.energyRef.current.playing = true; audio.energyRef.current.level = .8; audio.energyRef.current.bands.fill(180);
        const { rerender, unmount } = render(<AudioOrbInterviewer activity="speaking" session={audio}/>);
        const initial = context.clearRect.mock.calls.length;
        step(0); expect(context.clearRect).toHaveBeenCalledTimes(initial + 1);
        step(10); expect(context.clearRect).toHaveBeenCalledTimes(initial + 1);
        step(40); expect(context.clearRect).toHaveBeenCalledTimes(initial + 2);
        audio.energyRef.current.playing = false; audio.energyRef.current.level = 0;
        rerender(<AudioOrbInterviewer activity="listening" session={audio}/>);
        for (let index = 1; index <= 80 && frames.size; index++) step(40 + index * 40);
        expect(frames.size).toBe(0);
        expect(screen.getByText("Listening")).toBeInTheDocument();
        unmount(); expect(frames.size).toBe(0);
    });
    it("respects reduced motion with a static visualization even during speech", () => {
        reduced = true; const audio = session(); audio.energyRef.current.playing = true; audio.energyRef.current.level = 1;
        render(<AudioOrbInterviewer activity="speaking" session={audio}/>);
        expect(screen.getByLabelText("Audio interviewer")).toHaveAttribute("data-reduced-motion", "true");
        expect(requestAnimationFrame).not.toHaveBeenCalled();
        expect(screen.getByText("Speaking")).toBeInTheDocument();
    });
});
