import { Camera, CameraOff, Check, Clock3, Headphones, Loader2, Mic, MicOff, ShieldCheck } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/shared/components/ui/dialog";
import { useMicLevel } from "../../hooks/useMicLevel";
import type { RecordingPhase } from "../../hooks/useSessionRecording";
import type { ConsentCode, ConsentItem } from "../../types/interview.types";
import type { PreviewDevices } from "../../utils/prejoinDevices";
import { InterviewBrand } from "./InterviewBrand";
import { LocalAudioCheck } from "./LocalAudioCheck";
import "./prejoin.css";

interface DeviceCheckProps {
    title: string;
    description?: string;
    startLabel: string;
    phase: RecordingPhase;
    stream: MediaStream | null;
    showCamera: boolean;
    items: ConsentItem[];
    agreed: ConsentCode[];
    alreadyAgreed: boolean;
    busy: boolean;
    problem: string | null;
    onAgree: (code: ConsentCode, agreed: boolean) => void;
    onAllow: () => void;
    onStart: () => void;
    onLeave?: () => void;
    setup?: PreviewDevices;
    position?: string | null;
    candidateName?: string | null;
    durationMinutes?: number | null;
}
const NOTICES = {
    denied: "The camera or the microphone is blocked. Allow access in your browser, then try again.",
    missing: "A camera or microphone is missing or disconnected. Connect it, select it below, then try again.",
    unsupported: "This browser cannot record. Please use a supported browser on a computer.",
    unavailable: "The camera or the microphone could not be opened. Close other apps using it, or select another device.",
};

export function DeviceCheck(props: DeviceCheckProps) {
    const { title, description, startLabel, phase, stream, showCamera, items, agreed, alreadyAgreed, busy, problem, setup } = props;
    const video = useRef<HTMLVideoElement>(null);
    const level = useMicLevel(stream);
    const ready = phase === "ready" || phase === "recording";
    const locked = busy || phase === "requesting" || phase === "recording";
    const microphoneOn = setup?.microphoneEnabled !== false;
    const cameraOn = showCamera && setup?.cameraEnabled !== false;
    const consentId = useId();
    const termsAccepted = alreadyAgreed || items.every((item) => agreed.includes(item.code));
    const canStart = ready && (setup?.canStart ?? true) && termsAccepted;
    const failure = phase in NOTICES ? NOTICES[phase as keyof typeof NOTICES] : null;
    const inputPercent = stream && ready && microphoneOn && Number.isFinite(level) ? Math.round(Math.max(0, Math.min(1, level)) * 100) : 0;
    const inputHint = !ready || !stream ? "Microphone is not ready." : !microphoneOn ? "Microphone muted." : inputPercent === 0 ? "No signal yet. Speak a few words." : inputPercent < 15 ? "Quiet input. Try speaking a little louder." : inputPercent > 85 ? "Loud input. Try speaking a little softer." : "Input detected. Your microphone is receiving sound.";
    const outputSupported = typeof HTMLMediaElement !== "undefined" && "setSinkId" in HTMLMediaElement.prototype
        && typeof AudioContext !== "undefined" && "setSinkId" in AudioContext.prototype;
    useEffect(() => { if (video.current) video.current.srcObject = stream; }, [stream, cameraOn]);
    const recordings = items.filter((item) => item.code === "RECORD_AUDIO" || item.code === "RECORD_VIDEO");
    const recordingCodes = new Set(recordings.map((item) => item.code));
    const recordingText = recordings.length === 2 ? (() => {
        const audio = recordings.find((item) => item.code === "RECORD_AUDIO")!.text;
        const video = recordings.find((item) => item.code === "RECORD_VIDEO")!.text;
        if (audio === "I agree to audio recording for review by the interviewer." && video === "I agree to video recording for review by the interviewer.") {
            return "I agree to audio and video recording for review by the interviewer.";
        }
        const audioDays = /^My voice is recorded during the interview and kept for up to (\d+) days so the teacher can listen to it again\.$/.exec(audio);
        const videoDays = /^My camera is recorded during the interview and kept for up to (\d+) days so the teacher can watch it again\.$/.exec(video);
        if (audioDays && videoDays && audioDays[1] === videoDays[1]) {
            return `I agree to audio and video recording during the interview, kept for up to ${audioDays[1]} days for review by the interviewer.`;
        }
        return `${audio} ${video}`;
    })() : recordings[0]?.text;
    const consentGroups = items.flatMap((item) => {
        if (!recordingCodes.has(item.code)) return [{ codes: [item.code], text: item.text }];
        if (item !== recordings[0]) return [];
        return [{ codes: recordings.map((recording) => recording.code), text: recordingText ?? item.text }];
    });
    const devices = (kind: MediaDeviceKind) => setup?.devices.filter((device) => device.kind === kind) ?? [];
    return <div className="interview-prejoin">
        <header className="prejoin-heading"><InterviewBrand/><h1>{title}</h1>
            <div className="prejoin-meta">{props.position && props.position !== title && <span>{props.position}</span>}{props.durationMinutes != null && <span><Clock3 size={14}/> Up to {props.durationMinutes} minutes</span>}</div>
            {description && <p className="prejoin-intro">{description}</p>}
        </header>
        <div className="prejoin-grid">
            <section className="prejoin-camera" aria-label="Camera preview">
                <div className="prejoin-camera-view">
                    {showCamera && <video ref={video} autoPlay muted playsInline aria-label="Your camera" className={!stream || !cameraOn ? "prejoin-camera-hidden" : ""}/>}
                    {(!stream || !cameraOn) && <div className="prejoin-camera-placeholder"><CameraOff size={38}/><strong>{showCamera ? "Your camera is off" : "Camera is not required"}</strong><span>{showCamera ? "Your preview will appear here once you allow access." : "This interview uses your microphone."}</span></div>}
                    <div className="prejoin-preview-badge"><span className={stream && cameraOn ? "prejoin-dot" : "prejoin-dot off"}/>{phase === "recording" ? "Recording enabled" : stream && cameraOn ? "Preview only" : "Not recording"}</div>

                </div>
                <div className="prejoin-camera-toolbar"><span className="prejoin-candidate">{props.candidateName || "You"}</span><div className="prejoin-toggles">
                    {showCamera && <button type="button" aria-label={cameraOn ? "Turn camera off" : "Turn camera on"} aria-pressed={cameraOn} disabled={!stream || locked || !setup} onClick={setup?.toggleCamera}>{cameraOn ? <Camera size={19}/> : <CameraOff size={19}/>}<span>Camera</span></button>}
                    <button type="button" aria-label={microphoneOn ? "Mute microphone" : "Unmute microphone"} aria-pressed={microphoneOn} disabled={!stream || locked || !setup} onClick={setup?.toggleMicrophone}>{microphoneOn ? <Mic size={19}/> : <MicOff size={19}/>}<span>Microphone</span></button>
                </div><span className="sr-only">Only you can see this preview</span></div>
                {showCamera && <label className="prejoin-device-select"><Camera size={16}/><span className="sr-only">Camera</span><select aria-label="Camera" value={setup?.cameraId ?? ""} disabled={locked || !stream || !setup} onChange={(event) => setup?.select("camera", event.target.value)}><option value="">System default camera</option>{devices("videoinput").map((device, i) => <option key={device.deviceId} value={device.deviceId}>{device.label || `Camera ${i + 1}`}</option>)}</select></label>}
            </section>
            <div className="prejoin-audio-column">
                <section className="prejoin-panel" aria-label="Audio settings"><h2><span className="prejoin-radio"><Check size={13}/></span>Computer audio</h2>
                    <div className="prejoin-panel-body"><label className="prejoin-field"><span><Mic size={16}/>Microphone</span><select aria-label="Microphone" value={setup?.microphoneId ?? ""} disabled={locked || !stream || !setup} onChange={(event) => setup?.select("microphone",event.target.value)}><option value="">System default microphone</option>{devices("audioinput").map((device, i) => <option key={device.deviceId} value={device.deviceId}>{device.label || `Microphone ${i+1}`}</option>)}</select></label>
                    <div className={`prejoin-meter-row ${inputPercent > 85 ? "prejoin-meter-row--loud" : ""}`}>
                        <div className="prejoin-meter-heading"><span><Mic size={15}/>Microphone input</span><strong>{inputPercent}%</strong></div>
                        <div role="meter" aria-label="Microphone level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={inputPercent} aria-valuetext={`${inputPercent}% input level`} className="prejoin-meter"><div style={{width:`${inputPercent}%`}}/></div>
                        <p>{inputHint}</p>
                    </div>
                    <label className="prejoin-field"><span><Headphones size={16}/>Speaker</span><select aria-label="Speaker" value={setup?.speakerId ?? ""} disabled={!outputSupported || !stream || locked || !setup} onChange={(event) => setup?.selectSpeaker(event.target.value)}><option value="">System default speaker</option>{devices("audiooutput").map((device, i) => <option key={device.deviceId} value={device.deviceId}>{device.label || `Speaker ${i+1}`}</option>)}</select></label>
                    {!outputSupported && <p className="prejoin-helper">This browser uses your system default speaker. Change the output in your computer settings.</p>}
                    <LocalAudioCheck key={`${setup?.microphoneId ?? ""}:${stream?.id ?? ""}`} stream={stream} outputId={setup?.speakerId} disabled={locked || !microphoneOn}/>
                    </div>
                </section>
                <div className="prejoin-readiness" aria-label="Device readiness"><span className={ready && (!showCamera || cameraOn) ? "ok" : ""}><Check size={14}/>{showCamera ? ready && cameraOn ? "Camera ready" : "Camera required" : "Camera optional"}</span><span className={ready && microphoneOn ? "ok" : ""}><Check size={14}/>{ready && microphoneOn ? "Microphone ready" : "Microphone required"}</span></div>
            </div>
        </div>
        <aside className="flex items-start gap-2 text-sm leading-5 text-slate-700" aria-label="Answer timing">
            <Clock3 size={16} className="mt-0.5 shrink-0" aria-hidden="true"/>
            <p><strong>Need more time?</strong> With 30 seconds left, you can add up to <strong>30 extra seconds</strong> once per answer. If you’re still speaking in the last 3 seconds, unused extra time is added automatically. The interview can run over so you can finish your final answer.</p>
        </aside>
        {(failure || problem) && <div role="alert" className="prejoin-error">{failure || problem}</div>}
        {!alreadyAgreed && items.length > 0 && <div className="prejoin-consent">
            <Checkbox id={consentId} checked={termsAccepted} disabled={locked} onCheckedChange={(checked) => items.forEach((item) => props.onAgree(item.code, checked === true))} aria-label="I agree to the interview terms."/>
            <Dialog>
                <span><label htmlFor={consentId}>I agree to the</label>{" "}<DialogTrigger asChild><button type="button" className="prejoin-terms-link">interview terms</button></DialogTrigger>.</span>
                <DialogContent className="prejoin-terms-dialog"><DialogTitle>Interview terms</DialogTitle><DialogDescription>Review the terms for this interview before agreeing.</DialogDescription>
                    <ol className="prejoin-terms-list">{consentGroups.map((group) => <li key={group.codes.join("-")}>{group.text}</li>)}
                        {items.some(item => item.code === "RECORD_AUDIO" || item.code === "RECORD_VIDEO") && <li>Pending uploads are encrypted on this device for recovery for up to two hours. Reopen the interview page in this browser to retry before the session ends.</li>}
                        {items.some(item => item.code === "RECORD_AUDIO") && <li>The recording may include the interviewer’s spoken questions as well as your answers. Only your microphone is used for transcription.</li>}
                    </ol>
                </DialogContent>
            </Dialog>
        </div>}
        <footer className="prejoin-footer"><p><ShieldCheck size={17}/>{phase === "recording" ? "Recording was enabled when you pressed Start. Retry to continue." : "Recording begins only after you agree and press Start."}</p><div><button type="button" className="prejoin-secondary" disabled={busy} onClick={props.onLeave}>Leave setup</button>
            {ready ? <button type="button" className="prejoin-primary" disabled={!canStart || busy} onClick={props.onStart}>{busy && <Loader2 className="animate-spin" size={16}/>} {startLabel}</button> : <button type="button" className="prejoin-primary" disabled={!termsAccepted || locked || phase === "unsupported"} onClick={props.onAllow}>{phase === "requesting" ? <><Loader2 className="animate-spin" size={16}/>Waiting for your permission...</> : showCamera ? "Allow camera and microphone" : "Allow microphone"}</button>}
        </div></footer>
    </div>;
}
