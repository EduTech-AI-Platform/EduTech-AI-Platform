import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import InterviewJoinPage from "./InterviewJoinPage";
const state=vi.hoisted(()=>({events:[] as string[], current:"IN_PROGRESS", next:"REPORTING", begin:vi.fn(), release:vi.fn()}));
vi.mock("../hooks/useSessionRecording",()=>({useSessionRecording:()=>({phase:"recording",stream:null,release:state.release,begin:state.begin,flushForHandoff:async()=>{state.events.push("flush");},complete:async()=>undefined})}));
vi.mock("../hooks/useCandidateSession",()=>({useCandidateSession:()=>({interview:{interviewId:"room",status:state.current,questionCount:5,answeredCount:0,currentQuestion:{number:1,text:"Question"},consent:{given:true,recordAudio:true,recordVideo:true,items:[]}},accessToken:"token",sendAnswer:async (_text:string,_meta:unknown,beforeStore:(next:{status:string})=>Promise<void>)=>{state.events.push("answer");await beforeStore({status:state.next});}})}));
vi.mock("../components/candidate/InterviewRoom",()=>({InterviewRoom:({onAnswer}:{onAnswer:(text:string)=>void})=><button onClick={()=>onAnswer("Answer")}>Submit test answer</button>}));
beforeEach(()=>{state.events=[];state.current="IN_PROGRESS";state.next="REPORTING";state.begin.mockReset();state.begin.mockImplementation(async()=>{state.events.push("resume");return true;});});
describe("adaptive recording boundary",()=>{
 it("ends ungraded coaching without promising a review",()=>{
  state.current="PRACTICE_COMPLETED";
  render(<MemoryRouter><InterviewJoinPage/></MemoryRouter>);
  expect(screen.getByText(/Practice complete. No score will be issued/)).toBeInTheDocument();
  expect(screen.queryByText(/submitted for review/)).toBeNull();
 });
 it("flushes evidence before an answer that ends earlier than the cap",async()=>{
  render(<MemoryRouter><InterviewJoinPage/></MemoryRouter>);fireEvent.click(screen.getByText("Submit test answer"));
  await waitFor(()=>expect(state.events).toEqual(["flush","answer"]));expect(state.begin).not.toHaveBeenCalled();
 });
 it("resumes recording before storing a continuing turn",async()=>{
  state.next="IN_PROGRESS";render(<MemoryRouter><InterviewJoinPage/></MemoryRouter>);fireEvent.click(screen.getByText("Submit test answer"));
  await waitFor(()=>expect(state.events).toEqual(["flush","answer","resume"]));
 });
});
