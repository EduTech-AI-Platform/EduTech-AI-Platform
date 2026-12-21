import { useEffect, useRef, useState } from "react";
import { encodeWav } from "../../utils/wav";
import { setAudioOutput } from "../../utils/prejoinDevices";

export function LocalAudioCheck({ stream, outputId = "", disabled = false }: { stream: MediaStream | null; outputId?: string; disabled?: boolean }) {
    const [recording, setRecording] = useState(false);
    const [sample, setSample] = useState<string | null>(null);
    const [notice, setNotice] = useState("");
    const recorder = useRef<MediaRecorder | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const player = useRef<HTMLAudioElement | null>(null);
    useEffect(() => () => {
        if (timer.current) clearTimeout(timer.current);
        if (recorder.current) { recorder.current.onstop = null; recorder.current.ondataavailable = null; if (recorder.current.state !== "inactive") recorder.current.stop(); }
        player.current?.pause();
    }, []);
    useEffect(() => () => { if (sample) URL.revokeObjectURL(sample); }, [sample]);
    const play = async (url: string) => {
        try {
            player.current?.pause();
            const audio = new Audio(url); player.current = audio;
            await setAudioOutput(audio, outputId); await audio.play(); setNotice("Playing through your selected speaker.");
        } catch { setNotice("Audio could not play. Check your speaker selection and browser permissions."); }
    };
    const testSpeaker = async () => {
        const rate = 16000;
        const samples = Float32Array.from({ length: rate }, (_, i) => Math.sin(2 * Math.PI * 520 * i / rate) * 0.1 * Math.sin(Math.PI * i / rate));
        const url = URL.createObjectURL(encodeWav(samples));
        await play(url); setTimeout(() => URL.revokeObjectURL(url), 2500);
    };
    const record = () => {
        if (!stream || typeof MediaRecorder === "undefined") return;
        try {
            const parts: Blob[] = [];
            const local = new MediaRecorder(new MediaStream(stream.getAudioTracks())); recorder.current = local;
            local.ondataavailable = (event) => { if (event.data.size) parts.push(event.data); };
            local.onstop = () => {
                setRecording(false); setSample(URL.createObjectURL(new Blob(parts, { type: local.mimeType || "audio/webm" })));
                setNotice("Sample ready. It stays on this device and is not uploaded."); recorder.current = null;
            };
            local.start(); setRecording(true); setNotice("Say a few words. Recording a 3-second local sample…");
            timer.current = setTimeout(() => { if (local.state !== "inactive") local.stop(); }, 3000);
        } catch { setNotice("The microphone sample could not be recorded. Check your microphone."); }
    };
    return <div className="prejoin-audio-check">
        <div className="prejoin-test-actions"><button type="button" onClick={() => void testSpeaker()} disabled={disabled || recording}>Test speaker</button><button type="button" onClick={record} disabled={disabled || recording || !stream}>{recording ? "Recording sample…" : "Test microphone"}</button>{sample && <button type="button" disabled={disabled || recording} onClick={() => void play(sample)}>Play sample</button>}</div>
        <p className="prejoin-helper" role="status">{notice || "Audio checks run locally. Nothing is sent to AI."}</p>
    </div>;
}
