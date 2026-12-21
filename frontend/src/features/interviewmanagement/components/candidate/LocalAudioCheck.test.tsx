import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocalAudioCheck } from "./LocalAudioCheck";
const play=vi.fn().mockResolvedValue(undefined);const sink=vi.fn().mockResolvedValue(undefined);
class LocalRecorder {
 state="inactive";mimeType="audio/webm";onstop:(()=>void)|null=null;ondataavailable:((e:{data:Blob})=>void)|null=null;
 start(){this.state="recording";}
 stop(){this.state="inactive";this.ondataavailable?.({data:new Blob(["sample"])});this.onstop?.();}
}
beforeEach(()=>{
 vi.useFakeTimers();play.mockClear();sink.mockClear();
 vi.stubGlobal("Audio",class {play=play;pause=vi.fn();setSinkId=sink;});vi.stubGlobal("MediaRecorder",LocalRecorder);vi.stubGlobal("MediaStream",class {});vi.stubGlobal("fetch",vi.fn());
 Object.defineProperty(URL,"createObjectURL",{configurable:true,value:vi.fn(()=>"blob:local-test")});Object.defineProperty(URL,"revokeObjectURL",{configurable:true,value:vi.fn()});
});
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});
describe("local prejoin audio checks",()=>{
 it("plays a locally generated speaker test through the selected device",async()=>{
  render(<LocalAudioCheck stream={null} outputId="speaker-1"/>);
  await act(async()=>{fireEvent.click(screen.getByText("Test speaker"));});
  expect(sink).toHaveBeenCalledWith("speaker-1");expect(play).toHaveBeenCalled();expect(fetch).not.toHaveBeenCalled();
 });
 it("records a short local sample without uploading it",async()=>{
  const stream={getAudioTracks:()=>[{}]} as unknown as MediaStream;
  render(<LocalAudioCheck stream={stream}/>);fireEvent.click(screen.getByText("Test microphone"));
  expect(screen.getByText("Recording sample…")).toBeDisabled();
  await act(async()=>{vi.advanceTimersByTime(3000);});
  expect(screen.getByText("Play sample")).toBeInTheDocument();expect(fetch).not.toHaveBeenCalled();
  expect(screen.getByText(/stays on this device/)).toBeInTheDocument();
 });
});
