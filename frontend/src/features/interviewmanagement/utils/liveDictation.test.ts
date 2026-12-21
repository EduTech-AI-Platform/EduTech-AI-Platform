import { afterEach, expect, it, vi } from "vitest";
import { openLiveDictation } from "./liveDictation";

afterEach(() => { vi.unstubAllGlobals(); });

async function setup(dialogue = false, activateEarly = false) {
    const port = {
        onmessage: (_event: { data: Int16Array | null }) => {},
        postMessage: () => port.onmessage({ data: null }),
    };
    const disconnect = vi.fn();
    const send = vi.fn();
    class Socket {
        static OPEN = 1;
        static current: Socket;
        readyState = 1;
        send = send;
        close = vi.fn();
        onmessage!: (event: { data: string }) => void;
        onerror!: () => void;
        constructor() { Socket.current = this; }
        receive(data: object) { this.onmessage({ data: JSON.stringify(data) }); }
    }
    vi.stubGlobal("WebSocket", Socket);
    vi.stubGlobal("AudioContext", class {
        sampleRate = 16000;
        audioWorklet = { addModule: vi.fn() };
        resume = vi.fn();
        close = vi.fn().mockResolvedValue(undefined);
        createMediaStreamSource() { return { connect: vi.fn() }; }
    });
    vi.stubGlobal("AudioWorkletNode", class {
        port = port;
        connect = vi.fn();
        disconnect = disconnect;
    });
    const complete = vi.fn().mockResolvedValue({ text: "xin chào", repeatRequested: false });
    const frame = vi.fn(async (_receipt: string, _sequence: number, _data: string, end: boolean) =>
        ({ text: end ? "Live answer" : "", repeatRequested: false }));
    const start = vi.fn(async () => ({ name: dialogue ? "dialogue" : "test", receipt: "one" }));
    const live = openLiveDictation({} as MediaStream, {
        start, complete, frame,
    });
    if (activateEarly) {
        await live.prepareCapture();
        live.activate();
    }
    if (dialogue) {
        await new Promise(resolve => setTimeout(resolve, 0));
    } else await vi.waitFor(() => expect(Socket.current).toBeDefined());
    const socket = Socket.current;
    if (!dialogue) socket.receive({ setupComplete: {} });
    return { live, socket, complete, disconnect, port, send, frame, start };
}

it("arms a first answer after local capture attaches without waiting for the provider", async () => {
    const { live, port, start, frame } = await setup(true, true);
    port.onmessage({ data: new Int16Array(1600) });
    expect(await live.finish()).toMatchObject({ text: "Live answer" });
    expect(start).toHaveBeenCalledOnce();
    expect(frame).toHaveBeenCalled();
});

it("keeps pre-roll local until answering and completes once with ordered fragments", async () => {
    const { live, socket, complete, disconnect, port, send } = await setup();
    for (let n = 0; n < 10; n++) port.onmessage({ data: new Int16Array(1600) });
    expect(send).not.toHaveBeenCalled();
    live.activate(true);
    expect(send).toHaveBeenCalledTimes(6);
    for (const text of ["xin ", "chào"]) socket.receive({ serverContent: { inputTranscription: { text } } });
    const result = live.finish();
    socket.receive({ serverContent: { turnComplete: true } });
    expect(await result).toEqual({ text: "xin chào", repeatRequested: false });
    expect(complete).toHaveBeenCalledWith("one", 1, "xin chào");
    expect(disconnect).toHaveBeenCalledOnce();
});

it("falls back to the recording on a broken connection without sending a partial transcript", async () => {
    const { live, socket, complete, disconnect, port, send } = await setup();
    port.onmessage({ data: new Int16Array(1600) });
    live.activate();
    expect(send).toHaveBeenCalledTimes(1);
    socket.receive({ serverContent: { inputTranscription: { text: "partial" } } });
    const result = live.finish();
    socket.onerror();
    expect(await result).toBeNull();
    expect(complete).not.toHaveBeenCalled();
    expect(disconnect).toHaveBeenCalledOnce();
});

it("sends ordered PCM batches to the server and commits the trailing audio once", async () => {
    const { live, port, frame, complete, disconnect } = await setup(true);
    live.activate();
    for (let n = 0; n < 10; n++) port.onmessage({ data: new Int16Array(1600) });
    expect(await live.finish()).toEqual({ text: "Live answer", repeatRequested: false });
    expect(frame).toHaveBeenCalledTimes(2);
    expect(frame).toHaveBeenNthCalledWith(1, "one", 0, expect.any(String), false);
    expect(frame).toHaveBeenNthCalledWith(2, "one", 1, expect.any(String), true);
    expect(atob(frame.mock.calls[1][2])).toHaveLength(6400);
    expect(complete).not.toHaveBeenCalled();
    expect(disconnect).toHaveBeenCalledOnce();
});

it("replays acknowledged, missing and newly captured samples in order on a fresh receipt", async () => {
    const { live, port, frame, start } = await setup(true);
    live.activate();
    start.mockResolvedValueOnce({ name: "dialogue", receipt: "two" });
    const push = (n: number) => port.onmessage({ data: new Int16Array([n]) });
    for (let n = 0; n < 8; n++) push(n);
    await Promise.resolve();
    frame.mockRejectedValueOnce(new Error("offline")).mockRejectedValueOnce(new Error("offline"));
    for (let n = 8; n < 21; n++) push(n);
    await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(2));
    push(21);
    expect(await live.finish()).toMatchObject({ text: "Live answer" });
    const calls = frame.mock.calls.filter(([id]) => id === "two");
    expect(calls.map(([, seq]) => seq)).toEqual([0, 1]);
    expect(calls.map(([, , , end]) => end)).toEqual([false, true]);
    const samples = calls.flatMap(([, , data]) => Array.from(new Int16Array(Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer)));
    expect(samples).toEqual(Array.from({ length: 22 }, (_, n) => n));
});

it("stops reconnecting after the replacement fails and leaves WAV recovery available", async () => {
    const { live, port, frame, start } = await setup(true);
    frame.mockRejectedValue(new Error("offline"));
    live.activate();
    for (let n = 0; n < 8; n++) port.onmessage({ data: new Int16Array([n]) });
    await vi.waitFor(() => expect(frame).toHaveBeenCalledTimes(4));
    expect(await live.finish()).toBeNull();
    expect(start).toHaveBeenCalledTimes(2);
});

it("does not restart a cancelled turn during backoff", async () => {
    const { live, port, frame, start } = await setup(true);
    frame.mockRejectedValueOnce(new Error("offline")).mockRejectedValueOnce(new Error("offline"));
    live.activate();
    for (let n = 0; n < 8; n++) port.onmessage({ data: new Int16Array([n]) });
    await new Promise(resolve => setTimeout(resolve, 10));
    live.cancel();
    await new Promise(resolve => setTimeout(resolve, 200));
    expect(start).toHaveBeenCalledOnce();
});

it("retries a single missed batch on the original receipt before replacing a session", async () => {
    const { live, port, frame, start } = await setup(true);
    frame.mockRejectedValueOnce(new Error("offline"));
    live.activate();
    for (let n = 0; n < 8; n++) port.onmessage({ data: new Int16Array([n]) });
    await vi.waitFor(() => expect(frame).toHaveBeenCalledTimes(2));
    expect(frame.mock.calls[0]).toEqual(frame.mock.calls[1]);
    expect(await live.finish()).toMatchObject({ text: "Live answer" });
    expect(start).toHaveBeenCalledOnce();
});

it("drains a slow uplink in bounded four-second requests without losing the tail", async () => {
    const { live, port, frame } = await setup(true);
    live.activate();
    for (let n = 0; n < 53; n++) port.onmessage({ data: new Int16Array(1600).fill(n) });
    expect(await live.finish()).toMatchObject({ text: "Live answer" });
    const calls = frame.mock.calls;
    expect(calls.map(([, , data, end]) => [atob(data).length, end])).toEqual([
        [25600, false], [128000, false], [16000, true],
    ]);
    const pcm = calls.map(([, , data]) => atob(data)).join("");
    for (let n = 0; n < 53; n++) expect(pcm.charCodeAt(n * 3200)).toBe(n);
});
