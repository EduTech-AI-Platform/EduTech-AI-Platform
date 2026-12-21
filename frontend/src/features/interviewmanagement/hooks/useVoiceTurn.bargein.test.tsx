import { StrictMode } from "react";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useVoiceTurn } from "./useVoiceTurn";
import { startRecording } from "../utils/recorder";
const state = vi.hoisted(() => ({ enabled: false, interrupt: () => undefined, recorder: { markStart: vi.fn(), stop: vi.fn(async () => new Blob(["answer"])), cancel: vi.fn() } }));
vi.mock("./useBargeIn", () => ({ useBargeIn: (_stream: unknown, _enabled: boolean, callback: () => void) => { state.enabled = _enabled; state.interrupt = callback; } }));
vi.mock("../utils/recorder", () => ({ startRecording: vi.fn(async () => state.recorder), RECORDING_ERRORS: {} }));
beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(startRecording).mockImplementation(async () => state.recorder);
});
const live = vi.hoisted(() => ({ activate: vi.fn(), finish: vi.fn(), cancel: vi.fn() }));
vi.mock("../utils/liveDictation", () => ({ openLiveDictation: () => live }));
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const options = () => ({ stream: {} as MediaStream, onInterrupt: vi.fn(), reading: true, readingExpected: true, canHear: true, level: .6,
    limits: { silencePromptSeconds: 8, answerLimitSeconds: 90, maxRepeats: 1 },
    transcribe: vi.fn(async () => ({ text: "Full earlier answer and clarification", repeatRequested: false })),
    onSubmit: vi.fn(), onRepeat: vi.fn(), onFallback: vi.fn() });
describe("interrupted voice turns", () => {
    it.each([true, false])("submits once with a live result or local fallback (connected %s)", async connected => {
        vi.useFakeTimers();
        vi.stubGlobal("AudioWorkletNode", class {});
        live.finish.mockResolvedValueOnce(connected ? { text: "Live answer", repeatRequested: false } : null);
        const props = { ...options(), liveApi: { start: vi.fn(), complete: vi.fn() } };
        const { result, rerender } = renderHook(given => useVoiceTurn(given), { initialProps: props });
        await act(async () => { await vi.advanceTimersByTimeAsync(1); });
        act(() => state.interrupt());
        rerender({ ...props, reading: false });
        await act(async () => { await vi.advanceTimersByTimeAsync(1); });
        expect(live.activate).toHaveBeenCalledWith(true);
        await act(async () => result.current.done());
        expect(live.finish).toHaveBeenCalledOnce();
        expect(props.transcribe).toHaveBeenCalledTimes(connected ? 0 : 1);
        expect(props.onSubmit).toHaveBeenCalledOnce();
        expect(props.onSubmit).toHaveBeenCalledWith(connected ? "Live answer" : "Full earlier answer and clarification",
            { cutShort: false, repeats: 0 });
    });
    it("arms before speech and keeps the pre-roll marker when opening the answer turn", async () => {
        vi.useFakeTimers();
        const interrupt = vi.fn();
        const submit = vi.fn();
        const stream = {} as MediaStream;
        const props = { stream, onInterrupt: interrupt, reading: true, readingExpected: true, canHear: true, level: .6,
            limits: { silencePromptSeconds: 8, answerLimitSeconds: 90, maxRepeats: 1 },
            transcribe: vi.fn(async () => ({ text: "Let me clarify", repeatRequested: false })), onSubmit: submit, onRepeat: vi.fn(), onFallback: vi.fn() };
        const { result, rerender } = renderHook((options) => useVoiceTurn(options), { initialProps: props });
        await act(async () => undefined);
        act(() => state.interrupt());
        expect(interrupt).toHaveBeenCalledOnce();
        expect(state.recorder.markStart).toHaveBeenCalledOnce();
        rerender({ ...props, reading: false });
        await act(async () => { await vi.advanceTimersByTimeAsync(1); });
        expect(result.current.phase).toBe("answering");
        expect(result.current.spoke).toBe(true);
        expect(state.recorder.markStart).toHaveBeenCalledOnce();
        await act(async () => result.current.done());
        expect(submit).toHaveBeenCalledWith("Let me clarify", { cutShort: false, repeats: 0 });
    });
    it("arms interruption under StrictMode and cancels only the stale preparation", async () => {
        const stale = { ...state.recorder, cancel: vi.fn() };
        const current = { ...state.recorder, cancel: vi.fn() };
        vi.mocked(startRecording).mockResolvedValueOnce(stale).mockResolvedValueOnce(current);
        const props = options();
        renderHook(() => useVoiceTurn(props), { wrapper: StrictMode });
        await act(async () => undefined);
        expect(stale.cancel).toHaveBeenCalledOnce();
        expect(current.cancel).not.toHaveBeenCalled();
        expect(state.enabled).toBe(true);
        act(() => state.interrupt());
        expect(props.onInterrupt).toHaveBeenCalledOnce();
    });
    it("interrupts Listen recovery while preserving the candidate audio already recorded", async () => {
        vi.useFakeTimers();
        const props = { ...options(), reading: false, readingExpected: false };
        const { result, rerender } = renderHook((given) => useVoiceTurn(given), { initialProps: props });
        await act(async () => { await vi.advanceTimersByTimeAsync(1); });
        expect(result.current.phase).toBe("answering");
        expect(state.recorder.markStart).toHaveBeenCalledOnce();
        rerender({ ...props, reading: true });
        expect(state.enabled).toBe(true);
        act(() => state.interrupt());
        expect(props.onInterrupt).toHaveBeenCalledOnce();
        expect(state.recorder.markStart).toHaveBeenCalledOnce();
        expect(state.recorder.cancel).not.toHaveBeenCalled();
        rerender(props);
        await act(async () => result.current.done());
        expect(props.onSubmit).toHaveBeenCalledWith("Full earlier answer and clarification", { cutShort: false, repeats: 0 });
    });
    it("fences a late recorder after the selected stream changes", async () => {
        let resolve!: (value: typeof state.recorder) => void;
        const stale = { ...state.recorder, cancel: vi.fn() };
        vi.mocked(startRecording).mockImplementationOnce(() => new Promise((done) => { resolve = done; }));
        const props = options();
        const { rerender } = renderHook((given) => useVoiceTurn(given), { initialProps: props });
        rerender({ ...props, stream: {} as MediaStream });
        await act(async () => resolve(stale));
        expect(stale.cancel).toHaveBeenCalledOnce();
        expect(state.recorder.cancel).not.toHaveBeenCalled();
        act(() => state.interrupt());
        expect(props.onInterrupt).toHaveBeenCalledOnce();
    });
});
