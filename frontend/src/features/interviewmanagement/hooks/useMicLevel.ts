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
        context.createMediaStreamSource(new MediaStream(stream.getAudioTracks())).connect(analyser);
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
            void context.close();
        };
    }, [stream]);

    return stream ? level : 0;
}
