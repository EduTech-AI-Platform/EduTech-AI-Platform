import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, KeyRound, Trash2 } from "lucide-react";
import client from "@/shared/api/axios";
import { Button } from "@/shared/components/ui/button";
import { interviewKeys } from "../hooks/useInterviewQueries";
import type { AiProviderInfo } from "../constants/aiProviders";
import type { AiKeyStatus } from "../types/interview.types";
import { GeminiKeyImport } from "./GeminiKeyImport";

interface Entry {
    id: string;
    lastFour: string;
    baseUrl?: string | null;
    enabled: boolean;
    model?: string;
    reason?: string;
    retryAt?: string;
}

export function PlatformKeyPanel({ provider, status }: { provider: AiProviderInfo; status: AiKeyStatus }) {
    const path = `/v1/interviewer-settings/ai/system-keys/${provider.code}/pool`;
    const cache = useQueryClient();
    const queryKey = [...interviewKeys.aiSettings, "pool", provider.code];
    const query = useQuery({
        queryKey,
        queryFn: async () => (await client.get<Entry[]>(path)).data,
        refetchInterval: 60000,
        retry: false,
    });
    const capacity = useQuery({
        queryKey: [...queryKey, "capacity"],
        queryFn: async () => (await client.get<Array<{ model: string; configured: number; available: number; waiting: number }>>(`${path}/capacity`)).data,
        refetchInterval: 10000,
        retry: false,
    });
    const rows = query.data ?? [];
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [removing, setRemoving] = useState<string>();
    const environment = status.configured && !status.lastFour;

    async function update(request: () => Promise<{ data: Entry[] }>, importing = false) {
        setBusy(true);
        setMessage("");
        try {
            await cache.cancelQueries({ queryKey });
            const { data } = await request();
            cache.setQueryData(queryKey, data);
            setRemoving(undefined);
            if (importing) setMessage(`${data.length - rows.length} new keys added. Existing keys were kept.`);
            void cache.invalidateQueries({ queryKey: interviewKeys.aiSettings, exact: true });
        } catch (error) {
            if (importing) throw error;
            setMessage("Could not save the key list. Refresh and try again.");
            void query.refetch();
        } finally {
            setBusy(false);
        }
    }

    function move(from: number, to: number) {
        const ids = rows.map(row => row.id);
        [ids[from], ids[to]] = [ids[to], ids[from]];
        void update(() => client.put(path + "/priority", ids));
    }

    return <section aria-label={provider.label + " platform keys"} className="space-y-3 rounded-xl border p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                    <KeyRound className="size-4 text-primary" />{provider.label}
                    {query.isSuccess && <span className="text-xs font-normal text-muted-foreground">
                        {rows.filter(row => row.enabled).length} of {rows.length} enabled
                    </span>}
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">{provider.help}</p>
            </div>
            {capacity.data?.filter(row => row.waiting || row.available <= row.configured * 0.3).map(row =>
                <div key={row.model} role="alert" className={row.available <= row.configured * 0.1 ? "text-red-700" : "text-amber-700"}>
                    {row.model} · {row.available}/{row.configured} keys available · {row.waiting} interviews waiting
                    {!row.available && " · Add a key to resume interviews."}
                </div>)}
            {query.isSuccess && <GeminiKeyImport platform={{
                label: provider.label,
                workspace: provider.needsAddress ? rows[0]?.baseUrl ?? status.baseUrl ?? "" : undefined,
                save: (apiKeys, address) => update(() => client.post(path, { apiKeys, baseUrl: address || undefined }), true),
            }} onImported={() => setRemoving(undefined)} />}
        </div>
        {query.isPending && <div className="h-12 animate-pulse rounded-md bg-muted" aria-label="Loading keys" />}
        {query.isError && <Button variant="outline" size="sm" onClick={() => void query.refetch()}>Retry loading keys</Button>}
        {environment && <p className="text-xs">A fallback key is set by the server configuration.</p>}
        {rows.length > 0 && <>
            <p className="text-xs text-muted-foreground">Keys run in order. Rate-limited keys are skipped for the affected model until retry time.</p>
            <ol className="max-h-80 divide-y overflow-y-auto rounded-lg border">
                {rows.map((row, index) => {
                    const name = "key " + (index + 1);
                    const paused = row.retryAt && Date.parse(row.retryAt) > Date.now();
                    return <li key={row.id} className="flex flex-wrap items-center gap-2 p-2 text-xs">
                        <span className="w-7 text-center tabular-nums text-muted-foreground">{index + 1}</span>
                        <div className="min-w-32 flex-1">
                            <span className="font-mono">••••{row.lastFour}</span>
                            {row.baseUrl && <p className="max-w-64 truncate text-muted-foreground" title={row.baseUrl}>{row.baseUrl}</p>}
                            {!row.enabled ? <p>Disabled</p> : paused && <p className="text-amber-700 dark:text-amber-400">
                                {row.reason === "INVALID" ? "Key rejected" : row.reason === "PAYMENT_REQUIRED" ? "Check Gemini billing"
                                    : row.reason === "TEMPORARY" ? "Temporarily unavailable · " + row.model : "Limited · " + row.model} · Retry {new Date(row.retryAt!).toLocaleString()}
                            </p>}
                        </div>
                        <div className="flex items-center gap-1">
                            <Button size="icon" variant="ghost" aria-label={"Move " + name + " up"} disabled={busy || index === 0}
                                onClick={() => move(index, index - 1)}><ArrowUp /></Button>
                            <Button size="icon" variant="ghost" aria-label={"Move " + name + " down"} disabled={busy || index === rows.length - 1}
                                onClick={() => move(index, index + 1)}><ArrowDown /></Button>
                            <Button size="sm" variant="outline" disabled={busy}
                                onClick={() => void update(() => client.patch(path + "/" + row.id, JSON.stringify(!row.enabled),
                                    { headers: { "Content-Type": "application/json" } }))}>
                                {row.enabled ? "Disable" : "Enable"}
                            </Button>
                            {removing === row.id ? <>
                                <Button variant="destructive" size="sm" disabled={busy}
                                    onClick={() => void update(() => client.delete(path + "/" + row.id))}>Confirm removal</Button>
                                <Button size="sm" variant="ghost" onClick={() => setRemoving(undefined)}>Cancel</Button>
                            </> : <Button size="icon" variant="ghost" className="text-destructive" aria-label={"Remove " + name}
                                disabled={busy} onClick={() => setRemoving(row.id)}><Trash2 /></Button>}
                        </div>
                    </li>;
                })}
            </ol>
        </>}
        {message && <p role="status" className="text-xs">{message}</p>}
    </section>;
}
