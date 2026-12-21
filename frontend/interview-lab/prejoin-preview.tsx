import { createRoot } from "react-dom/client";
import { useState } from "react";
import "../src/shared/styles/global.css";
import { CandidateShell } from "../src/features/interviewmanagement/components/candidate/CandidateShell";
import { DeviceCheck } from "../src/features/interviewmanagement/components/candidate/DeviceCheck";
import { useSessionRecording } from "../src/features/interviewmanagement/hooks/useSessionRecording";
import type { ConsentCode } from "../src/features/interviewmanagement/types/interview.types";
function Preview() {
 const recording=useSessionRecording(null);
 const [agreed,setAgreed]=useState<ConsentCode[]>([]);
 const [message,setMessage]=useState("");
 return <CandidateShell setup><p style={{textAlign:"center",fontSize:10,color:"#94a3b8",marginBottom:16}}>DESIGN PREVIEW · NO INTERVIEW WILL BE STARTED</p><DeviceCheck title="Engineering Leadership Interview" position="Java Team Lead" candidateName="Hieu Tran Duc" durationMinutes={25} description={message} startLabel="Start interview" phase={recording.phase} stream={recording.stream} setup={recording.setup} showCamera items={[{code:"RECORD_AUDIO",text:"I agree to audio recording for review by the interviewer."},{code:"RECORD_VIDEO",text:"I agree to video recording for review by the interviewer."}]} agreed={agreed} alreadyAgreed={false} busy={false} problem={null} onAgree={(code,yes)=>setAgreed(current=>yes?[...current,code]:current.filter(x=>x!==code))} onAllow={()=>void recording.prepare(true)} onStart={()=>setMessage("This design preview does not start or charge an interview.")} onLeave={()=>{recording.release();setMessage("Preview paused. No interview was cancelled.");}}/></CandidateShell>;
}
createRoot(document.getElementById("root")!).render(<Preview/>);
