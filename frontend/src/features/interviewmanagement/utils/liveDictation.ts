import { statusOf } from "../api/interview.errors";
import processor from "./livePcm.js?url";
import type { Dictation } from "../types/interview.types";

export interface LiveApi {
    start(): Promise<{ name: string; receipt: string }>;
    frame?(receipt: string, sequence: number, data: string, end: boolean): Promise<Dictation>;
    complete(receipt: string, seconds: number, text: string): Promise<Dictation>;
}

const endpoint = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained";

export function openLiveDictation(stream: MediaStream, api: LiveApi) {
    let socket: WebSocket | undefined;
    let graph: AudioContext | undefined;
    let node: AudioWorkletNode | undefined;
    let active = false;
    let closed = false;
    let ready = false;
    let dialogue = false;
    let sequence = 0;
    let cursor = 0;
    let replacements = 0;
    let startFailures = 0;
    let retryTimer: number | undefined;
    let drainTimer: number | undefined;
    let finishing = false;
    let inFlight = false;
    let ending = false;
    let sampleCount = 0;
    let text = "";
    let receipt = "";
    const frames: Int16Array[] = [];
    let resolve!: (result: Dictation | null) => void;
    const result = new Promise<Dictation | null>(done => { resolve = done; });
    let markAttached!: () => void;
    const attached = new Promise<void>(resolve => { markAttached = resolve; });
    const close = () => {
        markAttached();
        closed = true;
        window.clearTimeout(retryTimer);
        window.clearTimeout(drainTimer);
        node?.disconnect();
        void graph?.close().catch(() => undefined);
        socket?.close();
        frames.length = 0;
    };
    const cancel = () => {
        if (!closed) close();
        resolve(null);
    };
    const reconnect = (error?: unknown) => {
        if (closed || retryTimer !== undefined) return;
        const status = statusOf(error);
        if (finishing || ending || (status && status < 500 && status !== 408)) return cancel();
        if (ready && ++replacements > 1) return cancel();
        if (!ready && ++startFailures > 2) return cancel();
        window.clearTimeout(drainTimer);
        drainTimer = undefined;
        ready = false;
        inFlight = false;
        if (socket) {
            socket.onclose = socket.onerror = socket.onmessage = socket.onopen = null;
            socket.close();
            socket = undefined;
        }
        receipt = "";
        sequence = cursor = sampleCount = 0;
        text = "";
        retryTimer = window.setTimeout(() => {
            retryTimer = undefined;
            if (!closed) void start().catch(reconnect);
        }, startFailures ? 750 * startFailures : 150);
    };
    const send = (message: object) => {
        if (socket?.readyState !== WebSocket.OPEN || socket.bufferedAmount > 320000) return cancel();
        socket.send(JSON.stringify({ realtimeInput: message }));
    };
    const flush = () => {
        if (!active || !ready || closed) return;
        if (dialogue) {
            if (inFlight || (!ending && frames.length - cursor < 8)) return;
            const batch = frames.slice(cursor, cursor + 40);
            const pcm = new Int16Array(batch.reduce((length, frame) => length + frame.length, 0));
            let offset = 0;
            for (const frame of batch) {
                pcm.set(frame, offset);
                offset += frame.length;
            }
            const bytes = new Uint8Array(pcm.buffer);
            let binary = "";
            for (let start = 0; start < bytes.length; start += 8192) {
                binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
            }
            const data = btoa(binary);
            const end = ending && cursor + batch.length === frames.length;
            inFlight = true;
            const index = sequence++;
            const transmit = () => api.frame!(receipt, index, data, end);
            void transmit().catch(error => {
                const status = statusOf(error);
                if (closed || finishing || end || (status && status < 500)) throw error;
                return transmit();
            }).then(response => {
                if (closed) return;
                inFlight = false;
                cursor += batch.length;
                if (!end) return flush();
                close();
                resolve(response.text.trim() ? response : null);
            }).catch(reconnect);
            return;
        }
        if (drainTimer !== undefined) return;
        while (cursor < frames.length) {
            if (socket && socket.bufferedAmount > 256000) {
                drainTimer = window.setTimeout(() => {
                    drainTimer = undefined;
                    flush();
                }, 40);
                return;
            }
            const frame = frames[cursor++];
            const data = btoa(String.fromCharCode(...new Uint8Array(frame.buffer)));
            send({ audio: { data, mimeType: "audio/pcm;rate=16000" } });
            sampleCount += frame.length;
        }
        if (ending) send({ activityEnd: {} });
    };
    const connect = async () => {
        graph = new AudioContext({ sampleRate: 16000 });
        await Promise.all([graph.audioWorklet.addModule(processor), graph.resume()]);
        if (closed) return;
        if (active || graph.sampleRate !== 16000) return cancel();
        node = new AudioWorkletNode(graph, "interview-pcm");
        graph.createMediaStreamSource(stream).connect(node);
        node.connect(graph.destination);
        node.onprocessorerror = cancel;
        node.port.onmessage = ({ data }) => {
            if (closed) return;
            if (data === null) ending = true;
            else frames.push(data);
            if (!active && frames.length > 5) frames.shift();
            if (frames.length > 2400) return cancel();
            flush();
        };
        markAttached();
        await start().catch(reconnect);
    };
    const start = async () => {
        const ticket = await api.start();
        if (closed) return;
        receipt = ticket.receipt;
        if (ticket.name === "dialogue") {
            if (!api.frame) return cancel();
            dialogue = true;
            ready = true;
            flush();
            return;
        }
        socket = new WebSocket(endpoint + "?access_token=" + encodeURIComponent(ticket.name));
        socket.binaryType = "arraybuffer";
        socket.onopen = () => socket?.send(JSON.stringify({ setup: { model: "models/gemini-3.8-live" } }));
        socket.onclose = socket.onerror = () => reconnect();
        socket.onmessage = ({ data }) => {
            if (closed) return;
            try {
                const event = JSON.parse(typeof data === "string" ? data : new TextDecoder().decode(data));
                if (event.error || event.goAway) return reconnect();
                if (event.setupComplete) {
                    ready = true;
                    if (active) { send({ activityStart: {} }); flush(); }
                }
                const content = event.serverContent;
                if (content?.inputTranscription?.text) text += content.inputTranscription.text;
                if (content?.turnComplete) {
                    if (!ending || !text.trim() || text.length > 4000) return cancel();
                    close();
                    void api.complete(receipt, Math.ceil(sampleCount / 16000), text.trim()).then(resolve, cancel);
                }
            } catch { cancel(); }
        };
    };
    void connect().catch(cancel);
    return {
        async prepareCapture() {
            const timeout = window.setTimeout(cancel, 600);
            try { await attached; } finally { window.clearTimeout(timeout); }
        },
        activate(interrupted = false) {
            if (active || closed) return;
            if (!interrupted) frames.length = 0;
            active = true;
            if (ready && !dialogue) send({ activityStart: {} });
            flush();
        },
        async finish() {
            if (!node || closed || !active) { cancel(); return null; }
            if (finishing) return result;
            finishing = true;
            const timeout = window.setTimeout(cancel, dialogue || !ready ? 22000 : 3500);
            node.port.postMessage("finish");
            try { return await result; } finally { window.clearTimeout(timeout); }
        },
        cancel,
    };
}
