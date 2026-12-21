import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SmartVoiceAssistant } from "./SmartVoiceAssistant";

beforeEach(() => { Object.defineProperty(window,"matchMedia",{configurable:true,value:vi.fn(() => ({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()}))}); });

it("supports pasting HR/chat text into Smart Fill without opening mic", async () => {
  const onApply = vi.fn();
  const onExtractText = vi.fn().mockResolvedValue({ transcript: "An", suggestions: [{field:"firstName",value:"An",evidence:"An",confidence:"high"}] });
  render(<SmartVoiceAssistant open mode="create" onOpenChange={vi.fn()} fields={[{name:"firstName",label:"First name",prompt:"Name",inputKind:"short-text",defaultMergeMode:"replace"}]} currentValues={{}} onApply={onApply} onExtractText={onExtractText} />);
  fireEvent.click(screen.getByRole("tab", {name:/Smart Fill/}));
  fireEvent.change(screen.getByLabelText("Summary transcript"), {target:{value:"An"}});
  fireEvent.click(screen.getByText("Extract fields & review"));
  await waitFor(() => expect(screen.getByText("High confidence")).toBeInTheDocument());
  expect(onApply).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Apply to form"));
  expect(onApply).toHaveBeenCalledWith({firstName:"An"});
});

afterEach(() => vi.unstubAllGlobals());
class Recorder {
  static instance: Recorder;
  static isTypeSupported = () => true;
  state = "inactive";
  mimeType = "audio/webm";
  ondataavailable: ((event: {data:Blob}) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror = null;
  constructor() { Recorder.instance = this; }
  start() { this.state = "recording"; }
  stop() { this.state = "inactive"; this.ondataavailable?.({data:new Blob(["audio"], {type:this.mimeType})}); this.onstop?.(); }
}
it("records audio, reviews labels and confidence, and resolves clarification before Apply", async () => {
  const stop = vi.fn();
  const getUserMedia = vi.fn().mockResolvedValue({getTracks:() => [{stop}]});
  vi.stubGlobal("MediaRecorder", Recorder);
  Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{getUserMedia}});
  const onApply = vi.fn();
  const onExtractAudio = vi.fn().mockResolvedValue({transcript:"Engineering", suggestions:[{field:"departmentIds",values:["1"],evidence:"Engineering",confidence:"high"}],clarifications:[{field:"gender",reason:"ambiguous",message:"Choose gender",candidateOptions:[{id:"OTHER",label:"Other"}]}]});
  render(<SmartVoiceAssistant open mode="create" onOpenChange={vi.fn()} currentValues={{}} fields={[
    {name:"departmentIds",label:"Department",prompt:"Department",inputKind:"multi-catalog",defaultMergeMode:"replace",options:[{id:1,label:"Engineering"}]},
    {name:"gender",label:"Gender",prompt:"Gender",inputKind:"enum",defaultMergeMode:"replace",options:[{id:"OTHER",label:"Other"}]},
  ]} onApply={onApply} onExtractAudio={onExtractAudio} />);
  fireEvent.click(screen.getByRole("tab",{name:"Smart Fill"}));
  expect(getUserMedia).not.toHaveBeenCalled();
  await act(async () => fireEvent.click(screen.getByText("Record audio (VN/EN)")));
  fireEvent.click(screen.getByText("Stop recording"));
  expect(stop).toHaveBeenCalled();
  fireEvent.click(screen.getByText("Extract from audio"));
  await screen.findByText("High confidence");
  expect(onExtractAudio).toHaveBeenCalledWith(expect.any(Blob),expect.any(Array));
  expect(screen.getAllByText("Engineering").length).toBeGreaterThan(0);
  expect(screen.getByText("Needs quick input")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Other"));
  expect(onApply).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Apply to form"));
  expect(onApply).toHaveBeenCalledWith({departmentIds:[1],gender:"OTHER"});
});
it("revalidates changed permissions after asynchronous extraction and stops recording on close", async () => {
  const stop = vi.fn();
  vi.stubGlobal("MediaRecorder", Recorder);
  Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{getUserMedia:vi.fn().mockResolvedValue({getTracks:() => [{stop}]})}});
  let finish!: (value: {suggestions:Array<{field:string;value:string;evidence:string}>}) => void;
  const onExtractText = vi.fn(() => new Promise<{suggestions:Array<{field:string;value:string;evidence:string}>}>((resolve) => {finish=resolve;}));
  const props = {open:true,mode:"edit" as const,onOpenChange:vi.fn(),currentValues:{},onApply:vi.fn(),onExtractText};
  const fields = [{name:"firstName",label:"Name",prompt:"Name",inputKind:"short-text" as const,defaultMergeMode:"replace" as const}];
  const view = render(<SmartVoiceAssistant {...props} fields={fields} />);
  fireEvent.click(screen.getByRole("tab",{name:"Smart Fill"}));
  fireEvent.change(screen.getByLabelText("Summary transcript"),{target:{value:"An"}});
  fireEvent.click(screen.getByText("Extract fields & review"));
  view.rerender(<SmartVoiceAssistant {...props} fields={[]} />);
  await act(async () => finish({suggestions:[{field:"firstName",value:"An",evidence:"An"}]}));
  expect(screen.queryByText("Apply to form")).not.toBeInTheDocument();
  await act(async () => fireEvent.click(screen.getByText("Record audio (VN/EN)")));
  view.rerender(<SmartVoiceAssistant {...props} open={false} fields={[]} />);
  expect(stop).toHaveBeenCalled();
});

it("closes an in-flight extraction and reopens the same instance ready for a fresh request", async () => {
  let finish!: (result: {suggestions:Array<{field:string;value:string;evidence:string}>}) => void;
  const onExtractText = vi.fn(() => new Promise<{suggestions:Array<{field:string;value:string;evidence:string}>}>((resolve) => { finish=resolve; }));
  const props = {open:true,mode:"create" as const,onOpenChange:vi.fn(),currentValues:{},onApply:vi.fn(),onExtractText,fields:[{name:"firstName",label:"Name",prompt:"Name",inputKind:"short-text" as const,defaultMergeMode:"replace" as const}]};
  const view = render(<SmartVoiceAssistant {...props} />);
  fireEvent.click(screen.getByRole("tab",{name:"Smart Fill"}));
  fireEvent.change(screen.getByLabelText("Summary transcript"),{target:{value:"An"}});
  fireEvent.click(screen.getByText("Extract fields & review"));
  view.rerender(<SmartVoiceAssistant {...props} open={false} />);
  view.rerender(<SmartVoiceAssistant {...props} />);
  expect(screen.getByRole("tab",{name:"Smart Fill"})).toBeEnabled();
  fireEvent.click(screen.getByRole("tab",{name:"Smart Fill"}));
  expect(screen.getByLabelText("Summary transcript")).toHaveValue("");
  await act(async () => finish({suggestions:[{field:"firstName",value:"An",evidence:"An"}]}));
  expect(screen.queryByText("Apply to form")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Summary transcript"),{target:{value:"Mai"}});
  expect(screen.getByText("Extract fields & review")).toBeEnabled();
  fireEvent.click(screen.getByText("Extract fields & review"));
  expect(onExtractText).toHaveBeenCalledTimes(2);
});
it("releases recording tracks before extracting pasted text and entering review", async () => {
  const stop = vi.fn();
  vi.stubGlobal("MediaRecorder", Recorder);
  Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{getUserMedia:vi.fn().mockResolvedValue({getTracks:() => [{stop}]})}});
  const onExtractText = vi.fn(async () => {
    expect(stop).toHaveBeenCalled();
    return {suggestions:[{field:"firstName",value:"An",evidence:"An"}]};
  });
  render(<SmartVoiceAssistant open mode="create" onOpenChange={vi.fn()} fields={[{name:"firstName",label:"Name",prompt:"Name",inputKind:"short-text",defaultMergeMode:"replace"}]} currentValues={{}} onApply={vi.fn()} onExtractText={onExtractText} />);
  fireEvent.click(screen.getByRole("tab",{name:"Smart Fill"}));
  await act(async () => fireEvent.click(screen.getByText("Record audio (VN/EN)")));
  fireEvent.change(screen.getByLabelText("Summary transcript"),{target:{value:"An"}});
  fireEvent.click(screen.getByText("Extract fields & review"));
  await screen.findByText("Apply to form");
  expect(stop).toHaveBeenCalled();
});
it("shows an actionable error for a response containing only forbidden clarifications", async () => {
  render(<SmartVoiceAssistant open mode="create" onOpenChange={vi.fn()} fields={[]} currentValues={{}} onApply={vi.fn()} onExtractText={vi.fn().mockResolvedValue({suggestions:[],clarifications:[{field:"account",reason:"ambiguous",message:"Choose account"}]})} />);
  fireEvent.click(screen.getByRole("tab",{name:"Smart Fill"}));
  fireEvent.change(screen.getByLabelText("Summary transcript"),{target:{value:"An"}});
  fireEvent.click(screen.getByText("Extract fields & review"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Edit the summary and try again");
});

it("invalidates review evidence after transcript correction", async () => {
  render(<SmartVoiceAssistant open mode="create" onOpenChange={vi.fn()} fields={[{name:"firstName",label:"Name",prompt:"Name",inputKind:"short-text",defaultMergeMode:"replace"}]} currentValues={{}} onApply={vi.fn()} onExtractText={vi.fn().mockResolvedValue({suggestions:[{field:"firstName",value:"An",evidence:"An"}]})} />);
  fireEvent.click(screen.getByRole("tab",{name:"Smart Fill"}));
  fireEvent.change(screen.getByLabelText("Summary transcript"),{target:{value:"An"}});
  fireEvent.click(screen.getByText("Extract fields & review"));
  await screen.findByText("Apply to form");
  fireEvent.change(screen.getByLabelText("Review transcript"),{target:{value:"Mai"}});
  expect(screen.queryByText("Apply to form")).not.toBeInTheDocument();
  expect(screen.getByLabelText("Summary transcript")).toHaveValue("Mai");
});
it("preserves transcript edits during a pending extraction", async () => {
  let finish!: (result: {transcript:string;suggestions:[]}) => void;
  const extract = vi.fn(() => new Promise<{transcript:string;suggestions:[]}>(resolve => {finish=resolve;}));
  render(<SmartVoiceAssistant open mode="create" onOpenChange={vi.fn()} fields={[]} currentValues={{}} onApply={vi.fn()} onExtractText={extract} />);
  fireEvent.click(screen.getByRole("tab",{name:"Smart Fill"}));
  fireEvent.change(screen.getByLabelText("Summary transcript"),{target:{value:"An"}});
  fireEvent.click(screen.getByText("Extract fields & review"));
  fireEvent.change(screen.getByLabelText("Summary transcript"),{target:{value:"Mai"}});
  await act(async () => finish({transcript:"An",suggestions:[]}));
  expect(screen.getByLabelText("Summary transcript")).toHaveValue("Mai");
  expect(screen.getByText("Extract fields & review")).toBeEnabled();
});
