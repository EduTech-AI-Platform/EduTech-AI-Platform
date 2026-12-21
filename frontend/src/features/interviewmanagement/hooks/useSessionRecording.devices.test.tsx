import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSessionRecording } from "./useSessionRecording";
const recorder=vi.hoisted(()=>({start:vi.fn()}));
vi.mock("../utils/sessionRecorder",()=>({startSessionRecorder:recorder.start}));
function stream(){
 const audio={kind:"audio",enabled:true,stop:vi.fn(),addEventListener:vi.fn()};
 const video={kind:"video",enabled:true,stop:vi.fn(),addEventListener:vi.fn()};
 return {audio,video,value:{getTracks:()=>[audio,video],getAudioTracks:()=>[audio],getVideoTracks:()=>[video]} as unknown as MediaStream};
}
beforeEach(()=>{vi.stubGlobal("MediaStream",class {
 constructor(private tracks: {kind: string}[]) {}
 getTracks(){return this.tracks;}
 getAudioTracks(){return this.tracks.filter(t=>t.kind==="audio");}
 getVideoTracks(){return this.tracks.filter(t=>t.kind==="video");}
});vi.stubGlobal("MediaRecorder",class {});recorder.start.mockReset();recorder.start.mockResolvedValue({stopAndFlush:vi.fn(),hasLostParts:()=>false});});
afterEach(()=>vi.unstubAllGlobals());
describe("prejoin device selection",()=>{
 it("continues uploading the current recording during a long AI capacity wait",async()=>{
  const opened=stream();
  Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{
   getUserMedia:vi.fn().mockResolvedValue(opened.value),enumerateDevices:vi.fn().mockResolvedValue([])
  }});
  const resume=vi.fn().mockResolvedValue(undefined);
  recorder.start.mockResolvedValue({resume,stopAndFlush:vi.fn(),hasLostParts:()=>false});
  const {result,rerender}=renderHook((waiting:boolean)=>useSessionRecording("candidate",5,waiting),{initialProps:false});
  await act(()=>result.current.prepare(true));
  await act(async()=>{expect(await result.current.begin({audio:true,video:true})).toBe(true);});
  vi.useFakeTimers();
  try {
   rerender(true);
   await act(()=>vi.advanceTimersByTimeAsync(4000).then(()=>undefined));
   rerender(false);
   await act(()=>vi.advanceTimersByTimeAsync(1000).then(()=>undefined));
   expect(resume).not.toHaveBeenCalled();
   rerender(true);
   await act(()=>vi.advanceTimersByTimeAsync(5000).then(()=>undefined));
   expect(resume).toHaveBeenCalledOnce();
   expect(recorder.start).toHaveBeenCalledOnce();
  } finally {vi.useRealTimers();}
 });
 it("coalesces repeated start clicks into one recording container",async()=>{
  const opened=stream();Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{getUserMedia:vi.fn().mockResolvedValue(opened.value),enumerateDevices:vi.fn().mockResolvedValue([])}});
  let finish!:(value:unknown)=>void;recorder.start.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));
  const {result}=renderHook(()=>useSessionRecording("candidate"));await act(()=>result.current.prepare(true));
  await act(async()=>{
   const first=result.current.begin({audio:true,video:true});const second=result.current.begin({audio:true,video:true});
   finish({stopAndFlush:vi.fn(),discard:vi.fn().mockResolvedValue(undefined),hasLostParts:()=>false});expect(await first).toBe(true);expect(await second).toBe(true);
  });
  expect(recorder.start).toHaveBeenCalledOnce();
 });

 it("uses selected devices, releases old streams, and refuses a muted microphone",async()=>{
  const first=stream();const second=stream();const gum=vi.fn().mockResolvedValueOnce(first.value).mockResolvedValueOnce({getTracks:()=>[second.audio]});
  Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{getUserMedia:gum,enumerateDevices:vi.fn().mockResolvedValue([])}});
  const {result}=renderHook(()=>useSessionRecording("candidate"));
  await act(()=>result.current.prepare(true));expect(recorder.start).not.toHaveBeenCalled();
  act(()=>result.current.setup.toggleCamera());
  act(()=>result.current.setup.select("microphone","usb-microphone"));
  await waitFor(()=>expect(result.current.phase).toBe("ready"));
  expect(gum.mock.calls[1][0].audio.deviceId).toEqual({exact:"usb-microphone"});
  expect(gum.mock.calls[1][0].video).toBe(false);
  expect(first.audio.stop).toHaveBeenCalled();expect(first.video.stop).not.toHaveBeenCalled();
  expect(first.video.enabled).toBe(false);expect(result.current.stream?.getVideoTracks()[0]).toBe(first.video);
  act(()=>result.current.setup.toggleMicrophone());expect(second.audio.enabled).toBe(false);expect(result.current.setup.canStart).toBe(false);
  await act(async()=>{expect(await result.current.begin({audio:true,video:true})).toBe(false);});
  expect(recorder.start).not.toHaveBeenCalled();
 });
 it("keeps the old preview on a failed headset open and retries only the microphone",async()=>{
  const first=stream();const second=stream();const gum=vi.fn().mockResolvedValueOnce(first.value).mockRejectedValueOnce(new DOMException("Input unavailable","NotReadableError")).mockResolvedValueOnce({getTracks:()=>[second.audio]});
  Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{getUserMedia:gum,enumerateDevices:vi.fn().mockResolvedValue([])}});
  const {result}=renderHook(()=>useSessionRecording("candidate"));await act(()=>result.current.prepare(true));
  act(()=>result.current.setup.select("microphone","soundcore"));
  await waitFor(()=>expect(result.current.phase).toBe("unavailable"));
  expect(first.audio.stop).not.toHaveBeenCalled();expect(first.video.stop).not.toHaveBeenCalled();
  await act(()=>result.current.prepare(true));
  expect(gum.mock.calls[2][0]).toMatchObject({audio:{deviceId:{exact:"soundcore"}},video:false});
  expect(result.current.stream?.getVideoTracks()[0]).toBe(first.video);expect(first.video.stop).not.toHaveBeenCalled();
  expect(result.current.phase).toBe("ready");
 });
 it("replaces only the camera and retains the selected microphone",async()=>{
  const first=stream();const second=stream();const gum=vi.fn().mockResolvedValueOnce(first.value).mockResolvedValueOnce({getTracks:()=>[second.video]});
  Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{getUserMedia:gum,enumerateDevices:vi.fn().mockResolvedValue([])}});
  const {result}=renderHook(()=>useSessionRecording("candidate"));await act(()=>result.current.prepare(true));
  act(()=>result.current.setup.select("camera","new-camera"));
  await waitFor(()=>expect(result.current.phase).toBe("ready"));
  const expectedVideo = {width:{ideal:1280,max:1280},height:{ideal:720,max:720},frameRate:{ideal:24,max:24}};
  expect(gum.mock.calls[0][0].video).toMatchObject(expectedVideo);
  expect(gum.mock.calls[1][0]).toMatchObject({audio:false,video:{...expectedVideo,deviceId:{exact:"new-camera"}}});
  expect(result.current.stream?.getAudioTracks()[0]).toBe(first.audio);
  expect(first.audio.stop).not.toHaveBeenCalled();expect(first.video.stop).toHaveBeenCalledOnce();
 });
 it("discards a late replacement microphone after leaving without retaining live tracks",async()=>{
  const first=stream();const second=stream();let resolve!:(value:unknown)=>void;
  const gum=vi.fn().mockResolvedValueOnce(first.value).mockImplementationOnce(()=>new Promise(done=>{resolve=done;}));
  Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{getUserMedia:gum,enumerateDevices:vi.fn().mockResolvedValue([])}});
  const {result}=renderHook(()=>useSessionRecording("candidate"));await act(()=>result.current.prepare(true));
  act(()=>result.current.setup.select("microphone","soundcore"));act(()=>result.current.release());
  await act(async()=>{resolve({getTracks:()=>[second.audio]});});
  expect(result.current.phase).toBe("idle");expect(result.current.stream).toBeNull();
  expect(first.audio.stop).toHaveBeenCalledOnce();expect(first.video.stop).toHaveBeenCalledOnce();expect(second.audio.stop).toHaveBeenCalledOnce();
 });
 it("does not reopen devices when a pending permission request finishes after leaving",async()=>{
  const opened=stream();let resolve!:(value:MediaStream)=>void;
  Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{getUserMedia:vi.fn(()=>new Promise<MediaStream>(done=>{resolve=done;})),enumerateDevices:vi.fn().mockResolvedValue([])}});
  const {result}=renderHook(()=>useSessionRecording("candidate"));
  act(()=>{void result.current.prepare(true);});act(()=>result.current.release());
  await act(async()=>{resolve(opened.value);});
  expect(result.current.phase).toBe("idle");expect(result.current.stream).toBeNull();expect(opened.audio.stop).toHaveBeenCalled();expect(opened.video.stop).toHaveBeenCalled();expect(recorder.start).not.toHaveBeenCalled();
 });
 it("marks unplugged devices as missing and releases tracks when leaving",async()=>{
  const opened=stream();Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{getUserMedia:vi.fn().mockResolvedValue(opened.value),enumerateDevices:vi.fn().mockResolvedValue([])}});
  const {result}=renderHook(()=>useSessionRecording("candidate"));await act(()=>result.current.prepare(true));
  act(()=>opened.audio.addEventListener.mock.calls[0][1]());expect(result.current.phase).toBe("missing");expect(result.current.setup.canStart).toBe(false);
  act(()=>result.current.release());expect(opened.audio.stop).toHaveBeenCalled();expect(opened.video.stop).toHaveBeenCalled();
 });
});
