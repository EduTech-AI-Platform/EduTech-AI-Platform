import { useEffect, useRef } from "react";

export function useBargeIn(stream: MediaStream | null | undefined, enabled: boolean, onSpeech: () => void) {
    const latest = useRef(onSpeech);
    useEffect(() => { latest.current = onSpeech; }, [onSpeech]);
    useEffect(() => {
        if (!enabled || !stream?.getAudioTracks?.().length || typeof AudioContext === "undefined") return;
        const context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 1024;
        const source = context.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
        source.connect(analyser);
        const waveform = new Float32Array(analyser.fftSize);
        const spectrum = new Uint8Array(analyser.frequencyBinCount);
        let started: number | null = null;
        let frame = 0;
        let noise = .008;
        let fired = false;
        const measure = (now: number) => {
            analyser.getFloatTimeDomainData(waveform);
            analyser.getByteFrequencyData(spectrum);
            const rms = Math.sqrt(waveform.reduce((sum, sample) => sum + sample * sample, 0) / waveform.length);
            const low = Math.ceil(180 * analyser.fftSize / context.sampleRate);
            const high = Math.min(spectrum.length, Math.ceil(3500 * analyser.fftSize / context.sampleRate));
            let voiced = 0;
            for (let i = low; i < high; i++) if (spectrum[i] > 65) voiced++;
            const active = stream.getAudioTracks().some((track) => track.enabled && track.readyState !== "ended")
                && rms > Math.max(.025, noise * 3) && voiced >= 4;
            if (!active) { started = null; noise = noise * .98 + Math.min(rms, .015) * .02; }
            else started ??= now;
            if (started !== null && now - started >= 320) { fired = true; latest.current(); }
            if (!fired) frame = requestAnimationFrame(measure);
        };
        void context.resume().catch(() => undefined);
        frame = requestAnimationFrame(measure);
        return () => { cancelAnimationFrame(frame); source.disconnect(); void context.close(); };
    }, [stream, enabled]);
}
