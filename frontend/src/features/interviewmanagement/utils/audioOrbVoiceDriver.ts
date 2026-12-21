import { attachInterviewer } from "./recordingMix";
import { playMp3, playPcm } from "./questionStream";
import { setAudioOutput } from "./prejoinDevices";
import type { QuestionVoiceDriver } from "./interviewerMedia";

export interface OrbAudioSignal {
    level: number;
    bands: Uint8Array;
    playing: boolean;
}
export interface OrbSignalTarget { current: OrbAudioSignal; }
export const ORB_BAND_COUNT = 16;
const SAMPLE_INTERVAL_MS = 1000 / 30;
const START_TIMEOUT_MS = 1500;
const MAX_DURATION_SECONDS = 120;

async function resumeAudio(currentContext: AudioContext) {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
        await Promise.race([currentContext.resume(), new Promise<never>((_, reject) => {
            timeout = setTimeout(() => reject(new Error("Audio playback was blocked")), START_TIMEOUT_MS);
        })]);
    } finally { clearTimeout(timeout); }
    if (currentContext.state !== "running") throw new Error("Audio playback was blocked");
}

export function createOrbSignal(): OrbAudioSignal { return { level: 0, bands: new Uint8Array(ORB_BAND_COUNT), playing: false }; }

export function createAudioOrbVoiceDriver(energy: OrbSignalTarget, stream: MediaStream | null = null): { driver: QuestionVoiceDriver; dispose(): void } {
    let context: AudioContext | null = null;
    let gain: GainNode | null = null;
    let analyser: AnalyserNode | null = null;
    let source: AudioBufferSourceNode | null = null;
    let disconnectMix: (() => void) | undefined;
    let generation = 0;
    let streaming: AbortController | undefined;
    let outputId = "";
    let volume = 1;
    let frame: number | null = null;
    let pending: { resolve(): void; reject(error: Error): void } | null = null;
    let motionPreference: MediaQueryList | undefined;
    const motionChanged = () => {
        if (!energy.current.playing) return;
        if (motionPreference?.matches) {
            if (frame !== null) cancelAnimationFrame(frame);
            frame = null; energy.current.level = 0; energy.current.bands.fill(0);
        } else if (frame === null) sample();
    };
    const reset = () => {
        if (frame !== null) cancelAnimationFrame(frame);
        frame = null;
        motionPreference?.removeEventListener?.("change", motionChanged);
        motionPreference = undefined;
        energy.current.level = 0;
        energy.current.bands.fill(0);
        energy.current.playing = false;
    };
    const finish = (error?: Error) => {
        const current = pending;
        pending = null;
        if (source) { source.onended = null; source.disconnect(); source = null; }
        reset();
        if (error) current?.reject(error); else current?.resolve();
    };
    const stop = () => {
        generation++;
        streaming?.abort();
        streaming = undefined;
        if (source) { source.onended = null; try { source.stop(); } catch { source.disconnect(); } }
        finish(new DOMException("Playback stopped", "AbortError"));
    };
    const audioGraph = () => {
        if (!context || context.state === "closed") {
            context = new AudioContext();
            gain = context.createGain();
            gain.gain.value = volume;
            analyser = context.createAnalyser();
            analyser.fftSize = 1024;
            analyser.smoothingTimeConstant = .65;
            gain.connect(analyser);
            analyser.connect(context.destination);
        }
        disconnectMix ??= attachInterviewer(stream, gain!);
        return context;
    };
    const sample = () => {
        if (!analyser) return;
        if (!motionPreference) {
            motionPreference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
            motionPreference?.addEventListener?.("change", motionChanged);
        }
        if (motionPreference?.matches) return;
        const waveform = new Uint8Array(analyser.fftSize);
        const frequencies = new Uint8Array(analyser.frequencyBinCount);
        let previous = Number.NEGATIVE_INFINITY;
        const read = (now: number) => {
            if (!energy.current.playing || !analyser) return;
            if (motionPreference?.matches) {
                energy.current.level = 0; energy.current.bands.fill(0); frame = null; return;
            }
            if (now - previous >= SAMPLE_INTERVAL_MS) {
                previous = now;
                analyser.getByteTimeDomainData(waveform);
                analyser.getByteFrequencyData(frequencies);
                let squares = 0;
                for (const value of waveform) squares += ((value - 128) / 128) ** 2;
                energy.current.level = Math.min(1, Math.sqrt(squares / waveform.length) * 3);
                for (let band = 0; band < ORB_BAND_COUNT; band++) {
                    const sampleRate = context?.sampleRate ?? 48000;
                    const high = Math.min(8000, sampleRate / 2);
                    const from = Math.min(frequencies.length - 1, Math.floor(60 * (high / 60) ** (band / ORB_BAND_COUNT) * analyser.fftSize / sampleRate));
                    const to = Math.min(frequencies.length, Math.max(from + 1, Math.ceil(60 * (high / 60) ** ((band + 1) / ORB_BAND_COUNT) * analyser.fftSize / sampleRate)));
                    let total = 0;
                    for (let index = from; index < to; index++) total += frequencies[index];
                    energy.current.bands[band] = Math.round(total / Math.max(1, to - from));
                }
            }
            frame = requestAnimationFrame(read);
        };
        frame = requestAnimationFrame(read);
    };
    return {
        driver: {
            stop,
            setVolume(value) { volume = Math.max(0, Math.min(1, value)); if (gain) gain.gain.value = volume; },
            async setOutputDevice(id) { outputId = id; if (context) await setAudioOutput(context, id); },
            async playStream(stream, onStart, format) {
                stop();
                const current = new AbortController();
                streaming = current;
                try {
                    const graph = audioGraph();
                    await resumeAudio(graph);
                    current.signal.throwIfAborted();
                    await setAudioOutput(graph, outputId);
                    current.signal.throwIfAborted();
                    const play = format === "pcm" ? playPcm : playMp3;
                    await play(stream, graph, gain!, current.signal, () => {
                        if (current.signal.aborted || energy.current.playing) return;
                        energy.current.playing = true;
                        sample();
                        onStart();
                    });
                } finally {
                    if (streaming === current) {
                        streaming = undefined;
                        reset();
                    }
                }
            },
            async play(blob, onStart) {
                stop();
                const ticket = generation;
                const currentContext = audioGraph();
                const decoded = await currentContext.decodeAudioData(await blob.arrayBuffer());
                if (ticket !== generation) throw new DOMException("Playback stopped", "AbortError");
                if (decoded.duration <= 0 || decoded.duration > MAX_DURATION_SECONDS) throw new Error("Invalid question audio duration");
                await resumeAudio(currentContext);
                if (ticket !== generation) throw new DOMException("Playback stopped", "AbortError");
                await setAudioOutput(currentContext, outputId);
                if (ticket !== generation) throw new DOMException("Playback stopped", "AbortError");
                const next = currentContext.createBufferSource();
                next.buffer = decoded;
                next.connect(gain!);
                source = next;
                await new Promise<void>((resolve, reject) => {
                    pending = { resolve, reject };
                    next.onended = () => { if (ticket === generation && source === next) finish(); };
                    try { next.start(); onStart?.(); energy.current.playing = true; sample(); }
                    catch (error) { finish(error instanceof Error ? error : new Error("Audio could not start")); }
                });
            },
        },
        dispose() {
            stop();
            disconnectMix?.();
            disconnectMix = undefined;
            gain?.disconnect(); analyser?.disconnect();
            gain = null; analyser = null;
            const old = context; context = null;
            if (old && old.state !== "closed") void old.close().catch(() => undefined);
        },
    };
}
