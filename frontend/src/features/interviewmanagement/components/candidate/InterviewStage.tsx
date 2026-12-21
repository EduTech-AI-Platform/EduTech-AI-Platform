import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from "react";
import { Camera, CameraOff, Maximize, Mic, MicOff, Minimize2, Settings2, Send, VideoOff, LogOut } from "lucide-react";
import type { InterviewerActivity } from "../../utils/interviewerMedia";
import { TimeLeft } from "./TimeLeft";
import { AudioOrbInterviewer } from "./AudioOrbInterviewer";
import type { AudioOrbSession } from "../../hooks/useAudioOrb";
import "./voice-interview-scene.css";

interface InterviewStageProps {
    children?: ReactNode;
    stream?: MediaStream | null;
    level?: number;
    disabled: boolean;
    onSend: () => void;
    activity?: InterviewerActivity;
    orb?: AudioOrbSession;
    candidateName?: string | null;
    endsAt?: string | null;
    volume?: number;
    onVolume?: (value: number) => void;
    onChangeDevices?: () => void;
    deviceChangeDisabled?: boolean;
    onLeave?: () => void;
    requireAudio?: boolean;
    requireVideo?: boolean;
    onMediaState?: (ready: boolean) => void;
}

export function InterviewStage({ children, stream, level = 0, disabled, onSend, activity = "idle", orb, candidateName, endsAt, volume = 1, onVolume, onChangeDevices, deviceChangeDisabled, onLeave, requireAudio = false, requireVideo = false, onMediaState }: InterviewStageProps) {
    const surface = useRef<HTMLDivElement>(null);
    const [cameraOn, setCameraOn] = useState(true);
    const [microphoneOn, setMicrophoneOn] = useState(true);
    const [compact, setCompact] = useState(false);
    const [fullScreen, setFullScreen] = useState(false);
    const mediaReady = (!requireAudio || microphoneOn) && (!requireVideo || cameraOn);
    const hasMicrophone = !!stream?.getAudioTracks?.().some((track) => track.readyState !== "ended" && track.enabled !== false);
    const inputLevel = hasMicrophone && microphoneOn && Number.isFinite(level) ? Math.max(0, Math.min(1, level)) : 0;
    const inputPercent = Math.round(inputLevel * 100);
    const inputStatus = !microphoneOn ? "Muted" : !hasMicrophone ? "No mic" : inputPercent === 0 ? "No signal" : inputPercent < 15 ? "Quiet" : inputPercent > 85 ? "Loud" : "Speaking";
    const speakingLevel = activity === "listening" ? inputLevel : 0;
    useEffect(() => { onMediaState?.(mediaReady); }, [mediaReady, onMediaState]);
    useEffect(() => {
        const change = () => setFullScreen(!!document.fullscreenElement && document.fullscreenElement.contains(surface.current));
        document.addEventListener("fullscreenchange", change);
        return () => document.removeEventListener("fullscreenchange", change);
    }, []);
    const toggle = (kind: "audio" | "video") => {
        const tracks = kind === "audio" ? stream?.getAudioTracks() : stream?.getVideoTracks();
        const next = !(kind === "audio" ? microphoneOn : cameraOn);
        tracks?.forEach((track) => { track.enabled = next; });
        if (kind === "audio") setMicrophoneOn(next); else setCameraOn(next);
    };
    const fullscreen = async () => {
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await (surface.current?.closest<HTMLElement>(".call-shell > main") ?? surface.current)?.requestFullscreen();
        } catch { setFullScreen(false); }
    };
    const preview = useRef<HTMLVideoElement>(null);
    const showCamera = !!stream && typeof stream.getVideoTracks === "function" && stream.getVideoTracks().length > 0;

    useEffect(() => {
        const video = preview.current;
        if (video) video.srcObject = stream ?? null;
        return () => { if (video) video.srcObject = null; };
    }, [stream, showCamera, cameraOn, compact]);

    return (
        <div ref={surface} className="voice-interview-scene" aria-label="Interview stage">
            <div className="voice-interview-scene__surface">
            {fullScreen && !children && <div className="call-stage-timer"><TimeLeft endsAt={endsAt ?? null}/></div>}
            <AudioOrbInterviewer activity={activity} session={orb}/>
            {children && <div className="turn-focus">{children}</div>}
            {showCamera && <div className={`voice-interview-scene__preview ${compact ? "voice-interview-scene__preview--compact" : ""}`}>
                <div className="voice-interview-scene__camera-frame">
                {cameraOn && !compact ? <video ref={preview} autoPlay muted playsInline aria-label="Your camera" /> : <VideoOff size={24} aria-label="Camera preview hidden" />}
                <button type="button" aria-label={compact ? "Expand camera preview" : "Minimize camera preview"} onClick={() => setCompact(!compact)}><Minimize2 size={14}/></button>
                </div>
                <span className="voice-interview-scene__camera-name">{candidateName || "You"}</span>
            </div>}
            </div>
            {!mediaReady && <p className="call-device-warning" role="alert">This interview requires recording. Turn your {requireAudio && !microphoneOn ? "microphone" : "camera"} back on before sending your answer.</p>}
            <div className="call-toolbar" aria-label="Call controls">
                <div className="call-toolbar__devices">
                    <button type="button" disabled={!showCamera} aria-label={cameraOn ? "Turn camera off" : "Turn camera on"} aria-pressed={cameraOn} onClick={() => toggle("video")}>{cameraOn ? <Camera/> : <CameraOff/>}<span>Camera</span></button>
                    <div className="call-microphone-control"><button type="button" className="call-microphone" aria-label={microphoneOn ? "Mute microphone" : "Unmute microphone"} disabled={!stream} aria-pressed={microphoneOn} onClick={() => toggle("audio")} style={{ "--voice-scale": 1 + speakingLevel * 0.45 } as CSSProperties}>{microphoneOn ? <Mic/> : <MicOff/>}<span>Microphone</span></button>
                        <div className={`call-input-meter ${inputPercent > 85 ? "call-input-meter--loud" : ""}`}>
                            <div role="meter" aria-label="Microphone input level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={inputPercent} aria-valuetext={`${inputStatus}, ${inputPercent}% input level`} className="call-input-meter__track"><span style={{ width: `${inputPercent}%` }}/></div>
                            <span className="call-input-meter__label">{inputStatus}<span>{inputPercent}%</span></span>
                        </div>
                    </div>
                    {onChangeDevices && <button type="button" aria-label="Devices" onClick={onChangeDevices} disabled={activity === "thinking" || deviceChangeDisabled} title="Change devices between answers"><Settings2/><span>Devices</span></button>}
                </div>
                {!children && <span className="call-activity" aria-live="polite">{activity === "speaking" ? "Interviewer speaking" : activity === "thinking" ? "Please wait" : "Your turn"}</span>}
                <div className="call-toolbar__actions">
                    {onVolume && <label className="call-volume">Volume<input aria-label="Interviewer volume" type="range" min="0" max="1" step="0.05" value={volume} onChange={(event) => onVolume(Number(event.target.value))}/></label>}
                    <button type="button" aria-label={fullScreen ? "Exit full screen" : "Full screen"} onClick={() => void fullscreen()}><Maximize/><span>Full screen</span></button>
                    <button className="call-send" type="button" aria-label="Submit answer" onClick={onSend} disabled={disabled || !mediaReady}><Send/><span>Send answer</span></button>
                    {onLeave && <button type="button" className="call-leave" aria-label="Leave interview" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen().then(onLeave, onLeave); else onLeave(); }}><LogOut/><span>Leave interview</span></button>}
                </div>
            </div>
        </div>
    );
}
