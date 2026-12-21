import { createOrbSignal } from "../../utils/audioOrbVoiceDriver";
import { useEffect, useRef, useState } from "react";
import type { AudioOrbSession } from "../../hooks/useAudioOrb";
import type { InterviewerActivity } from "../../utils/interviewerMedia";
import "./audio-orb.css";

interface AudioOrbInterviewerProps { activity: InterviewerActivity; session?: AudioOrbSession; }
const FRAME_INTERVAL_MS = 1000 / 30;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

export function AudioOrbInterviewer({ activity, session }: AudioOrbInterviewerProps) {
    const [idleSignal] = useState(createOrbSignal);
    const energyRef = session?.energyRef;
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const displayLevel = useRef(0);
    const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia?.(REDUCED_MOTION).matches ?? false);
    useEffect(() => {
        const preference = window.matchMedia?.(REDUCED_MOTION);
        if (!preference) return;
        const changed = () => setReducedMotion(preference.matches);
        preference.addEventListener?.("change", changed);
        return () => preference.removeEventListener?.("change", changed);
    }, []);
    useEffect(() => {
        const canvas = canvasRef.current;
        const context = canvas?.getContext("2d");
        if (!canvas || !context) return;
        let frame: number | null = null;
        let previous: number | null = null;
        let rotation = 0;
        let size = 360;
        const draw = (level: number) => {
            const center = size / 2;
            const radius = size * .235;
            context.clearRect(0, 0, size, size);
            const glow = context.createRadialGradient(center, center, radius * .25, center, center, size * .49);
            glow.addColorStop(0, `rgba(80,218,255,${.22 + level * .15})`);
            glow.addColorStop(.45, "rgba(116,65,226,.18)");
            glow.addColorStop(.73, "rgba(221,66,196,.07)");
            glow.addColorStop(1, "rgba(29,46,86,0)");
            context.fillStyle = glow; context.fillRect(0, 0, size, size);
            for (let ring = 0; ring < 3; ring++) {
                context.beginPath();
                context.arc(center, center, radius * (1.25 + ring * .25), 0, Math.PI * 2);
                context.strokeStyle = `rgba(112,219,255,${.2 - ring * .045})`;
                context.lineWidth = ring === 0 ? 1.2 : .65; context.stroke();
            }
            const spectrum = context.createLinearGradient(center - radius * 1.6, center - radius, center + radius * 1.6, center + radius);
            spectrum.addColorStop(0, "#49e6ff"); spectrum.addColorStop(.38, "#7b8cff");
            spectrum.addColorStop(.72, "#c46bff"); spectrum.addColorStop(1, "#ff78d5");
            const bands = (energyRef?.current ?? idleSignal).bands;
            context.beginPath();
            for (let spoke = 0; spoke < 64; spoke++) {
                const angle = spoke / 64 * Math.PI * 2 - Math.PI / 2;
                const frequency = bands[Math.floor(spoke / 64 * bands.length)] / 255;
                const start = radius * 1.13;
                const length = size * .008 + level * size * .03 + frequency * level * size * .1;
                context.moveTo(center + Math.cos(angle) * start, center + Math.sin(angle) * start);
                context.lineTo(center + Math.cos(angle) * (start + length), center + Math.sin(angle) * (start + length));
            }
            context.strokeStyle = spectrum; context.lineWidth = Math.max(1.5, size * .005);
            context.shadowColor = "#a57bff"; context.shadowBlur = 4 + level * 8; context.stroke(); context.shadowBlur = 0;
            for (let segment = 0; segment < 12; segment++) {
                const angle = segment / 12 * Math.PI * 2 + rotation * .35;
                context.beginPath(); context.arc(center, center, radius * 1.68, angle, angle + Math.PI / 10);
                context.strokeStyle = segment % 3 === 0 ? "rgba(234,122,241,.6)" : "rgba(105,183,255,.45)";
                context.lineWidth = segment % 3 === 0 ? 2 : 1; context.stroke();
            }
            context.beginPath();
            for (let point = 0; point <= 96; point++) {
                const angle = point / 96 * Math.PI * 2;
                const band = bands[Math.floor(point / 96 * bands.length) % bands.length] / 255;
                const distance = radius * (1 + level * .12) + band * level * size * .065;
                const x = center + Math.cos(angle + rotation) * distance;
                const y = center + Math.sin(angle + rotation) * distance;
                if (point === 0) context.moveTo(x, y); else context.lineTo(x, y);
            }
            context.closePath(); context.strokeStyle = spectrum;
            context.lineWidth = 1.5 + level * 1.4; context.shadowColor = "#51d9ff";
            context.shadowBlur = 8 + level * 13; context.stroke(); context.shadowBlur = 0;
            const core = context.createRadialGradient(center - radius * .3, center - radius * .3, 0, center, center, radius * .83);
            core.addColorStop(0, "#c8ffff");
            core.addColorStop(.38, "#56d6ff");
            core.addColorStop(.72, "#5768ee");
            core.addColorStop(1, "#783ce4");
            context.beginPath(); context.arc(center, center, radius * (.79 + level * .08), 0, Math.PI * 2);
            context.fillStyle = core; context.fill();
            for (let wave = 0; wave < 14; wave++) {
                context.beginPath();
                for (let index = 0; index <= 80; index++) {
                    const x = index / 40 - 1;
                    const envelope = Math.cos(x * Math.PI / 2);
                    const y = Math.sin(4.5 * x + wave * .23 + rotation * 6) * (.16 + level * .23) + (wave - 7) * .024;
                    context.lineTo(center + x * radius * .77, center + radius * envelope * y);
                }
                context.strokeStyle = "rgba(255,255,255,.52)";
                context.lineWidth = .8;
                context.stroke();
            }
            for (let dot = 0; dot < 12; dot++) {
                const angle = dot / 12 * Math.PI * 2;
                context.beginPath(); context.arc(center + Math.cos(angle) * radius * 1.75, center + Math.sin(angle) * radius * 1.75, dot % 3 === 0 ? 2 : 1, 0, Math.PI * 2);
                context.fillStyle = "rgba(130,204,255,.55)"; context.fill();
            }
        };
        const resize = () => {
            size = Math.min(440, Math.max(180, canvas.getBoundingClientRect().width || 360));
            const ratio = Math.min(1.5, window.devicePixelRatio || 1);
            canvas.width = Math.round(size * ratio); canvas.height = Math.round(size * ratio);
            context.setTransform(ratio, 0, 0, ratio, 0, 0);
            draw(reducedMotion ? 0 : displayLevel.current);
        };
        resize();
        const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
        observer?.observe(canvas);
        const tick = (now: number) => {
            const elapsed = previous === null ? FRAME_INTERVAL_MS : now - previous;
            if (elapsed >= FRAME_INTERVAL_MS) {
                previous = now;
                const target = (energyRef?.current ?? idleSignal).playing ? (energyRef?.current ?? idleSignal).level : 0;
                const smoothing = 1 - Math.exp(-Math.min(elapsed, 100) / (target > displayLevel.current ? 85 : 220));
                displayLevel.current += (target - displayLevel.current) * smoothing;
                if (displayLevel.current < .001) displayLevel.current = 0;
                rotation += displayLevel.current * elapsed * .0001;
                draw(displayLevel.current);
            }
            if (activity === "speaking" || (energyRef?.current ?? idleSignal).playing || displayLevel.current > 0) frame = requestAnimationFrame(tick);
        };
        if (!reducedMotion && (activity === "speaking" || (energyRef?.current ?? idleSignal).playing || displayLevel.current > 0)) frame = requestAnimationFrame(tick);
        return () => { if (frame !== null) cancelAnimationFrame(frame); observer?.disconnect(); };
    }, [activity, energyRef, idleSignal, reducedMotion]);
    const description = activity === "speaking" ? "Speaking" : activity === "thinking" ? "Preparing a question" : "Listening";
    return <div className="voice-interview-scene__avatar audio-orb" aria-label="Audio interviewer" data-orb-activity={activity} data-reduced-motion={reducedMotion}>
        <div className="audio-orb__visual"><canvas ref={canvasRef} className="audio-orb__canvas" aria-hidden="true"/></div>
        <div className="voice-interview-scene__identity"><span>Interviewer</span><span className="voice-interview-scene__activity">{description}</span></div>
    </div>;
}
