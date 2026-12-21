import { useEffect, useState } from "react";

const SILENCE_CENTRE = 128;
const FULL_SCALE = 64;
const FFT_SIZE = 512;

export function useMicLevel(stream: MediaStream | null): number {
    const [level, setLevel] = useState(0);

    useEffect(() => {
        if (!stream || typeof AudioContext === "undefined" || stream.getAudioTracks().length === 0) return undefined;
        const context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = FFT_SIZE;
        const source = context.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
        source.connect(analyser);
        const resume = () => {
            if (context.state === "suspended") void context.resume().catch(() => undefined);
        };
        resume();
        window.addEventListener("pointerdown", resume);
        window.addEventListener("keydown", resume);
        const samples = new Uint8Array(analyser.fftSize);
        let frame = 0;
        const measure = () => {
            analyser.getByteTimeDomainData(samples);
            let peak = 0;
            for (const sample of samples) peak = Math.max(peak, Math.abs(sample - SILENCE_CENTRE));
            setLevel(Math.min(1, peak / FULL_SCALE));
            frame = window.requestAnimationFrame(measure);
        };
        frame = window.requestAnimationFrame(measure);
        return () => {
            window.cancelAnimationFrame(frame);
            window.removeEventListener("pointerdown", resume);
            window.removeEventListener("keydown", resume);
            source.disconnect();
            void context.close();
        };
    }, [stream]);

    return stream ? level : 0;
}
