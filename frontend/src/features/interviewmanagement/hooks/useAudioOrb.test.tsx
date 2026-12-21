import { StrictMode, type ReactNode } from "react";
import { renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { useAudioOrb } from "./useAudioOrb";

const audio = vi.hoisted(() => ({ driver: { play: vi.fn(), stop: vi.fn() }, dispose: vi.fn() }));
vi.mock("../utils/audioOrbVoiceDriver", () => ({
    createOrbSignal: () => ({ level: 0, bands: new Uint8Array(16), playing: false }),
    createAudioOrbVoiceDriver: () => audio,
}));
beforeEach(() => vi.clearAllMocks());
it("exposes no driver when disabled and keeps the energy ref stable across provider changes", () => {
    const { result, rerender, unmount } = renderHook(({ enabled }) => useAudioOrb(enabled), { initialProps: { enabled: false } });
    const signal = result.current.energyRef;
    expect(result.current.phase).toBe("disabled"); expect(result.current.driver).toBeUndefined();
    rerender({ enabled: true }); expect(result.current.phase).toBe("ready"); expect(result.current.driver).toBe(audio.driver);
    expect(result.current.energyRef).toBe(signal); unmount(); expect(audio.dispose).toHaveBeenCalled();
});
it("keeps one stable driver through StrictMode effect replay and disposes on unmount", () => {
    function Wrapper({ children }: { children: ReactNode }) { return <StrictMode>{children}</StrictMode>; }
    const { result, rerender, unmount } = renderHook(() => useAudioOrb(true), { wrapper: Wrapper });
    const driver = result.current.driver; rerender(); expect(result.current.driver).toBe(driver);
    expect(audio.driver.play).not.toHaveBeenCalled(); unmount(); expect(audio.dispose).toHaveBeenCalled();
});
