import type { RecordingKind } from "../types/interview.types";

const STORE = "parts";
const TTL = 2 * 60 * 60 * 1000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
type Part = {
    id: string;
    room: string;
    kind: RecordingKind;
    sequence: number;
    recorderId: string;
    expires: number;
    key: CryptoKey;
    iv: Uint8Array<ArrayBuffer>;
    payload: ArrayBuffer;
};
type Send = (token: string, kind: RecordingKind, sequence: number, data: Blob, recorderId: string) => Promise<number>;

let opening: Promise<IDBDatabase> | undefined;
function database() {
    return opening ??= new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("interview-recording-recovery", 1);
        request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            request.result.onversionchange = () => { request.result.close(); opening = undefined; };
            resolve(request.result);
        };
    }).catch(error => { opening = undefined; throw error; });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await database();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode, { durability: "strict" });
        const request = action(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = () => reject(tx.error ?? new Error("Recording storage unavailable"));
    });
}

const remove = (id: string) => run("readwrite", store => store.delete(id));
const keys = async () => (await run("readonly", store => store.getAllKeys())).map(String);
const lockName = (room: string) => "interview-media-" + room;
const binding = (id: string, expires: number) => encoder.encode(id + ":" + expires);
async function roomId(token: string) {
    const bytes = await crypto.subtle.digest("SHA-256", encoder.encode(token));
    return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, "0")).join("");
}

async function drain(room: string, send: Send) {
    let uploaded = 0;
    let expired = 0;
    for (const id of await keys()) {
        if (!id.startsWith(room + ":")) continue;
        const part: Part | undefined = await run("readonly", store => store.get(id));
        if (!part) continue;
        if (part.expires <= Date.now()) {
            await remove(id);
            expired++;
            continue;
        }
        const { key, iv, payload, kind, sequence, recorderId } = part;
        const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: binding(id, part.expires) }, key, payload);
        const length = new DataView(plain).getUint32(0);
        const token = decoder.decode(plain.slice(4, 4 + length));
        if (await roomId(token) !== room || id !== partId(room, kind, sequence, recorderId)) throw new Error("Invalid recording part");
        const next = await send(token, kind, sequence, new Blob([plain.slice(4 + length)]), recorderId);
        if (next <= sequence) throw new Error("Recording upload was not acknowledged");
        await remove(id);
        uploaded++;
    }
    return { uploaded, expired };
}

function partId(room: string, kind: RecordingKind, sequence: number, recorderId: string) {
    return [room, kind, String(sequence).padStart(10, "0"), recorderId].join(":");
}

export async function recoverRecordings(send: Send) {
    if (typeof indexedDB === "undefined" || !navigator.locks) return "idle";
    const rooms = new Set((await keys()).map(id => id.split(":")[0]));
    const results = await Promise.allSettled([...rooms].map(room =>
        navigator.locks.request(lockName(room), { ifAvailable: true }, lock => lock ? drain(room, send) : undefined)));
    if (results.some(result => result.status === "rejected")) throw new Error("Recording recovery pending");
    if (results.some(result => result.status === "fulfilled" && result.value?.expired)) return "expired";
    return results.some(result => result.status === "fulfilled" && result.value?.uploaded) ? "uploaded" : "idle";
}

export async function openRecordingJournal(token: string, send: Send) {
    const room = await roomId(token);
    const secret = encoder.encode(token);
    const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    await new Promise<void>((resolve, reject) => {
        void navigator.locks.request(lockName(room), { ifAvailable: true }, async lock => {
            if (!lock) throw new Error("Recording is active in another tab. Close it and retry.");
            await drain(room, send);
            resolve();
            await held;
        }).catch(reject);
    });
    return {
        release,
        async save(kind: RecordingKind, sequence: number, data: Blob, recorderId: string) {
            const id = partId(room, kind, sequence, recorderId);
            const expires = Date.now() + TTL;
            const iv = crypto.getRandomValues(new Uint8Array(12));
            const header = new ArrayBuffer(4);
            new DataView(header).setUint32(0, secret.length);
            const plain = await new Blob([header, secret, data]).arrayBuffer();
            const payload = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: binding(id, expires) }, key, plain);
            await run("readwrite", store => store.add({ id, room, kind, sequence, recorderId, expires, key, iv, payload } satisfies Part));
            return () => remove(id);
        },
    };
}
export type RecordingJournal = Awaited<ReturnType<typeof openRecordingJournal>>;
