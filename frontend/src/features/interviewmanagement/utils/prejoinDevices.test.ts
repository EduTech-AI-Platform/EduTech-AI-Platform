import { describe, expect, it, vi } from "vitest";
import { setAudioOutput } from "./prejoinDevices";
describe("selected speaker",()=>{
 it("routes audio to the selected output",async()=>{const target={setSinkId:vi.fn().mockResolvedValue(undefined)};await setAudioOutput(target,"usb-speaker");expect(target.setSinkId).toHaveBeenCalledWith("usb-speaker");});
 it("uses default output on unsupported browsers without pretending a custom selection worked",async()=>{await expect(setAudioOutput({},"")).resolves.toBeUndefined();await expect(setAudioOutput({},"usb-speaker")).rejects.toThrow("not supported");});
});
