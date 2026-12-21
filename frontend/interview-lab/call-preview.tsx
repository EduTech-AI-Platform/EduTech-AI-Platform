import { createRoot } from "react-dom/client";
import { useState, useRef } from "react";
import "../src/shared/styles/global.css";
import { CandidateShell } from "../src/features/interviewmanagement/components/candidate/CandidateShell";
import { InterviewStage } from "../src/features/interviewmanagement/components/candidate/InterviewStage";
import { InterviewBrand } from "../src/features/interviewmanagement/components/candidate/InterviewBrand";
import { TimeLeft } from "../src/features/interviewmanagement/components/candidate/TimeLeft";
import { useSessionRecording } from "../src/features/interviewmanagement/hooks/useSessionRecording";
import { useMicLevel } from "../src/features/interviewmanagement/hooks/useMicLevel";
import type { InterviewerActivity } from "../src/features/interviewmanagement/utils/interviewerMedia";

function Preview() {
    const devices = useSessionRecording(null);
    const level = useMicLevel(devices.stream);
    const videoRef = useRef<HTMLVideoElement>(null);
    const audioRef = useRef<HTMLAudioElement>(null);
    const [volume, setVolume] = useState(1);
    const [activity, setActivity] = useState<InterviewerActivity>("listening");
    const [notice, setNotice] = useState("Design preview. No interview, provider session or credit usage.");
    const [endsAt] = useState(() => new Date(Date.now() + 15 * 60000).toISOString());
    return <CandidateShell wide><div className="interview-call">
        <header className="call-header"><InterviewBrand/><h1>Engineering Leadership Interview</h1><TimeLeft endsAt={endsAt}/></header>
        <p className="text-xs text-slate-500" role="status">{notice}</p>
        <InterviewStage stream={devices.stream} candidateName="You" level={level} activity={activity} volume={volume} onVolume={setVolume} video={{ videoRef, audioRef, phase: "idle", reconnect: () => undefined }} onLeave={() => { devices.release(); setNotice("Preview devices released. No interview was ended."); }} disabled={!devices.stream || activity !== "listening"} onSend={() => setNotice("Preview only. No answer was sent.")} onChangeDevices={() => { devices.release(); setNotice("Devices released. Allow devices to preview again."); }}/>
        <div className="flex flex-wrap gap-2">
            <button className="prejoin-secondary" onClick={() => void devices.prepare(true)}>Allow preview devices</button>
            <button className="prejoin-secondary" onClick={() => setActivity("speaking")}>Preview speaking state</button>
            <button className="prejoin-secondary" onClick={() => setActivity("listening")}>Preview listening state</button>
            <button className="prejoin-secondary" onClick={() => setActivity("thinking")}>Preview waiting state</button>
        </div>
    </div></CandidateShell>;
}
createRoot(document.getElementById("root")!).render(<Preview/>);
