import { useState } from "react";
import { isAxiosError } from "axios";
import { Download, FileUp, Import, X } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/shared/components/ui/dialog";
import { API_KEY_RULE } from "../constants/interview.constants";
import { geminiProjects, personalKeys } from "../api/geminiProjects";

interface Props {
    platform?: {
        label: string;
        workspace?: string;
        save: (keys: string[], address: string) => Promise<void>;
    };
    onImported: (project: string) => void;
}

function importError(error: unknown) {
    const status = isAxiosError(error) ? error.response?.status : undefined;
    switch (status) {
        case 400: return "Check the key format, workspace and 1,000-key limit.";
        case 401: return "Your session expired. Sign in again.";
        case 403: return "You do not have permission to import these keys.";
        case 429: return "Too many requests. Wait a moment and try again.";
        case 503: return "The service is temporarily unavailable (503). Your keys are still here. Try again shortly.";
        default: return status ? `Import failed (${status}). Try again shortly.` : "Import failed. Check your connection and try again.";
    }
}

function parseKeys(text: string) {
    return text.trim().split(/[\s,;]+/).filter(Boolean);
}

function valid(key: string) {
    return key.length >= API_KEY_RULE.min && key.length <= API_KEY_RULE.max && API_KEY_RULE.pattern.test(key);
}

function ImportForm({ platform, onImported, busy, setBusy, cancel }: Props & {
    busy: boolean;
    setBusy: (value: boolean) => void;
    cancel: () => void;
}) {
    const [address, setAddress] = useState(platform?.workspace ?? "");
    const [input, setInput] = useState("");
    const [queue, setQueue] = useState<string[]>([]);
    const [error, setError] = useState("");
    const [reading, setReading] = useState(false);
    const draft = parseKeys(input);
    const keys = [...new Set([...queue, ...draft])];
    const duplicates = queue.length + draft.length - keys.length;
    const issue = draft.some(key => !valid(key)) ? "Check the key format."
        : keys.length > 1000 ? "Import up to 1,000 keys at once." : "";
    const ready = (platform?.workspace === undefined || !!address.trim()) && keys.length > 0 && !issue && !busy && !reading;
    const provider = platform?.workspace === undefined ? "gemini" : "qwen";
    const sample = [1, 2, 3].map(n => `<YOUR_${provider.toUpperCase()}_API_KEY_${n}>`).join("\r\n");

    function append(text?: string) {
        const incoming = text === undefined ? draft : parseKeys(text);
        if (!incoming.length || incoming.some(key => !valid(key))) {
            setError("Use one valid key per line. Replace all sample values.");
            return;
        }
        const next = [...queue, ...(text === undefined || !draft.every(valid) ? [] : draft), ...incoming];
        if (new Set(next).size > 1000) {
            setError("Import up to 1,000 keys at once.");
            return;
        }
        setQueue(next);
        setInput("");
        setError("");
    }

    async function submit() {
        if (!ready) return;
        setBusy(true);
        setError("");
        try {
            if (platform) {
                try {
                    await platform.save(keys, address.trim());
                } catch (error) {
                    if (!isAxiosError(error) || error.response?.status !== 503) throw error;
                    await new Promise(resolve => setTimeout(resolve, 800));
                    await platform.save(keys, address.trim());
                }
            } else await geminiProjects.add(keys);
            onImported(personalKeys);
        } catch (error) {
            setError(importError(error));
        } finally {
            setBusy(false);
        }
    }

    async function readFiles(files: File[]) {
        if (!files.length) return;
        if (files.some(file => !/\.txt$/i.test(file.name)) || files.reduce((sum, file) => sum + file.size, 0) > 512 * 1024) {
            setError("Choose .txt files up to 512 KB total.");
            return;
        }
        setReading(true);
        try {
            append((await Promise.all(files.map(file => file.text()))).join("\n"));
        } catch {
            setError("Could not read the files. Paste the keys instead.");
        } finally {
            setReading(false);
        }
    }

    return (
        <form className="space-y-4" onSubmit={event => { event.preventDefault(); void submit(); }}>
            <DialogHeader>
                <DialogTitle>Import {platform?.label ?? "Gemini"} keys</DialogTitle>
                <DialogDescription>Paste keys or select .txt files, one key per line.</DialogDescription>
            </DialogHeader>
            {platform?.workspace !== undefined && <label className="grid gap-2 text-sm font-medium">
                Workspace address
                <Input value={address} onChange={event => setAddress(event.target.value)} disabled={busy} type="url" required />
            </label>}
            <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-sm font-medium" htmlFor="gemini-secrets">API keys</label>
                    <a className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                        download={provider + "-keys-template.txt"} href={"data:text/plain;charset=utf-8," + encodeURIComponent(sample)}>
                        <Download className="size-3.5" />Download template
                    </a>
                </div>
                <Input id="gemini-secrets" type="password" value={input} placeholder={queue.length ? "Paste more keys" : "Paste one or more keys"}
                    autoComplete="new-password" disabled={busy || reading} spellCheck={false}
                    onChange={event => { setError(""); setInput(event.target.value); }}
                    onKeyDown={event => {
                        if (event.key === "Enter") {
                            event.preventDefault();
                            if (input.trim()) append();
                        }
                    }}
                    onPaste={event => {
                        event.preventDefault();
                        append(event.clipboardData.getData("text"));
                    }} />
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="relative inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium hover:bg-muted focus-within:ring-2 focus-within:ring-ring">
                        <FileUp className="size-4" /> Choose files
                        <input type="file" multiple className="sr-only" accept=".txt,text/plain" disabled={busy || reading} onChange={event => {
                            const files = Array.from(event.target.files ?? []);
                            event.target.value = "";
                            void readFiles(files);
                        }} />
                    </label>
                    {keys.length > 0 && <button type="button" className="text-xs text-muted-foreground hover:underline"
                        disabled={busy || reading} onClick={() => { setQueue([]); setInput(""); setError(""); }}>Clear all</button>}
                </div>
            </div>
            {queue.length > 0 && <div className="space-y-2 rounded-lg bg-muted/50 p-3">
                <p role="status" className="text-xs font-medium">
                    {keys.length} {keys.length === 1 ? "key" : "keys"} ready
                    {duplicates > 0 && ` · ${duplicates} duplicate${duplicates === 1 ? "" : "s"} skipped`}
                </p>
                <ul className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                    {[...new Set(queue)].map((key, index) => <li key={index}>
                        <button type="button" disabled={busy || reading} aria-label={`Remove key ${index + 1} ending in ${key.slice(-4)}`}
                            className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2 py-1 font-mono text-xs hover:text-destructive"
                            onClick={() => { setQueue(queue.filter(item => item !== key)); setError(""); }}>
                            ••••{key.slice(-4)}<X className="size-3" />
                        </button>
                    </li>)}
                </ul>
            </div>}
            {(issue || error) && <p role="alert" className="text-sm text-destructive">{issue || error}</p>}
            <DialogFooter>
                <Button type="button" variant="outline" disabled={busy} onClick={cancel}>Cancel</Button>
                <Button type="submit" disabled={!ready}>{busy ? "Importing…" : reading ? "Reading…" : "Import keys"}</Button>
            </DialogFooter>
        </form>
    );
}

export function GeminiKeyImport({ platform, onImported }: Props) {
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    return (
        <Dialog open={open} onOpenChange={next => { if (!busy) setOpen(next); }}>
            <DialogTrigger asChild><Button size="sm"><Import /> Import keys</Button></DialogTrigger>
            <DialogContent className="max-h-[90dvh] overflow-y-auto" showCloseButton={!busy}>
                <ImportForm platform={platform} busy={busy} setBusy={setBusy} cancel={() => setOpen(false)}
                    onImported={project => { setOpen(false); onImported(project); }} />
            </DialogContent>
        </Dialog>
    );
}
