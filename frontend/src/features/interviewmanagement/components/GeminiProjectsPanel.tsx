import { useState, type ReactNode } from "react";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ChevronsUp, ChevronLeft, ChevronRight, GripVertical, KeyRound, RefreshCw, Trash2 } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";
import { geminiProjects, personalKeys, type GeminiCredential, type GeminiUsage, type useGeminiProjects } from "../api/geminiProjects";
import { formatDateTime, formatTokens } from "../utils/format";
import { GeminiKeyImport } from "./GeminiKeyImport";

const pageSize = 8;
const statuses = {
    AVAILABLE: "Available", DAILY_LIMIT: "Daily limit", RATE_LIMIT: "Rate limited",
    TEMPORARY: "Temporarily unavailable", DENIED: "Access denied",
};

function QuestionFallback({ project }: { project: string }) {
    const query = useQuery({
        queryKey: ["interviews", "question-fallback", project],
        queryFn: () => geminiProjects.fallback(project),
        gcTime: 0, retry: false,
    });
    const [draft, setDraft] = useState<string>();
    const [saving, setSaving] = useState(false);
    const [failed, setFailed] = useState(false);
    if (query.isError) return <p role="alert">Question fallback settings are unavailable.</p>;
    if (!query.data?.options) return null;
    const { modelId, options } = query.data;
    const current = modelId ?? "";
    const selection = draft ?? current;
    async function save() {
        setSaving(true);
        setFailed(false);
        try {
            await geminiProjects.saveFallback(project, selection || null);
            await query.refetch({ throwOnError: true });
            setDraft(undefined);
        } catch {
            setFailed(true);
        } finally {
            setSaving(false);
        }
    }
    return (
        <div className="space-y-2 rounded-lg border bg-background p-3 text-sm">
            <label className="font-medium" htmlFor="question-fallback">Question fallback</label>
            <p className="text-xs text-muted-foreground">
                {options.length ? "When Gemini is limited or temporarily unavailable, Qwen can use the interview history to ask the next question. Your Qwen account may be charged. Changing key groups turns this off."
                    : "Save a personal Qwen key to use a backup model for questions."}
            </p>
            <div className="flex flex-wrap items-center gap-2">
                <select id="question-fallback" className="min-w-0 flex-1 rounded-md border bg-background p-2"
                    value={selection} disabled={saving || (!options.length && !current)}
                    onChange={event => setDraft(event.target.value)}>
                    <option value="">Off</option>
                    {current && !options.some(option => option.id === current) &&
                        <option value={current} disabled>Configured model unavailable</option>}
                    {options.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
                </select>
                <Button type="button" size="sm" variant="outline" disabled={saving || selection === current} onClick={save}>
                    Save fallback
                </Button>
            </div>
            {failed && <p role="alert" className="text-destructive">Could not save fallback. Refresh and try again.</p>}
        </div>
    );
}

function Metric({ name, count, limit }: { name: string; count: number; limit: number }) {
    const percent = limit > 0 ? count * 100 / limit : null;
    return (
        <div>
            <dt className="text-xs text-muted-foreground">{name}</dt>
            <dd className="mt-1 text-sm font-semibold tabular-nums">
                {formatTokens(count)}{percent !== null && <span className="font-normal text-muted-foreground"> / {formatTokens(limit)}</span>}
            </dd>
            {percent !== null && <div className="mt-2 h-1 overflow-hidden rounded bg-muted">
                <div style={{ width: Math.min(100, percent) + "%" }} className={cn("h-full rounded",
                    percent >= 90 ? "bg-destructive" : percent >= 80 ? "bg-amber-500" : "bg-primary")} />
            </div>}
        </div>
    );
}

function Usage({ item }: { item: GeminiUsage }) {
    return (
        <div className="rounded-lg border bg-background p-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
                <strong className="break-all">{item.model}</strong>
                <Badge variant={item.status === "AVAILABLE" ? "secondary" : "outline"}>{statuses[item.status] ?? item.status}</Badge>
                {item.retryAt && <span className="text-muted-foreground">Retry after {formatDateTime(item.retryAt)} local time</span>}
            </div>
            <dl className="mt-3 grid gap-3 sm:grid-cols-3">
                <Metric name="Requests today" count={item.requestsToday} limit={item.dailyLimit} />
                <Metric name="Requests / min" count={item.requestsMinute} limit={item.minuteLimit} />
                <Metric name="Tokens / min" count={item.tokensMinute} limit={item.tokenLimit} />
            </dl>
        </div>
    );
}

function PriorityRow({ entry, position, count, busy, move, children }: {
    entry: GeminiCredential;
    position: number;
    count: number;
    busy: boolean;
    move: (id: string, target: number) => void;
    children: ReactNode;
}) {
    const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
        useSortable({ id: entry.id, disabled: busy || count < 2 });
    const label = "key ending in " + entry.lastFour;
    return (
        <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }}
            className={cn("flex flex-wrap items-center gap-2 py-2 text-xs", isDragging && "relative z-10 rounded-md bg-background shadow-md")}>
            <div className="flex items-center gap-1">
                <button ref={setActivatorNodeRef} {...attributes} {...listeners} type="button"
                    aria-label={"Drag " + label} disabled={busy || count < 2}
                    className="cursor-grab touch-none rounded p-1 text-muted-foreground active:cursor-grabbing disabled:cursor-default">
                    <GripVertical className="size-4" />
                </button>
                <span className="min-w-6 font-medium tabular-nums">#{position + 1}</span>
                <Button type="button" variant="ghost" size="icon-xs" disabled={busy || position === 0}
                    title="Move to first" aria-label={"Move " + label + " to first"} onClick={() => move(entry.id, 0)}><ChevronsUp /></Button>
                <Button type="button" variant="ghost" size="icon-xs" disabled={busy || position === 0}
                    title="Move up" aria-label={"Move " + label + " up"} onClick={() => move(entry.id, position - 1)}><ArrowUp /></Button>
                <Button type="button" variant="ghost" size="icon-xs" disabled={busy || position === count - 1}
                    title="Move down" aria-label={"Move " + label + " down"} onClick={() => move(entry.id, position + 1)}><ArrowDown /></Button>
            </div>
            {children}
        </li>
    );
}

function CredentialList({ entries, busy, change }: {
    entries: GeminiCredential[];
    busy: boolean;
    change: (action: () => Promise<void>) => void;
}) {
    const [page, setPage] = useState(0);
    const [remove, setRemove] = useState<string | null>(null);
    const [filter, setFilter] = useState("");
    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
    );
    const visible = entries.filter(key => !filter || key.lastFour.toLowerCase().includes(filter.toLowerCase()));
    const pages = Math.ceil(visible.length / pageSize);
    const current = Math.max(0, Math.min(page, pages - 1));
    const rows = visible.slice(current * pageSize, (current + 1) * pageSize);
    const preferred = entries.find(key => key.enabled && !key.invalid);
    function move(id: string, target: number) {
        const from = entries.findIndex(key => key.id === id);
        if (busy || from < 0 || target < 0 || target >= entries.length || target === from) return;
        const ids = arrayMove(entries.map(key => key.id), from, target);
        change(async () => {
            await geminiProjects.prioritize(ids);
            if (!filter) setPage(Math.floor(target / pageSize));
        });
    }
    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium">{entries.length} saved · {entries.filter(k => k.enabled && !k.invalid).length} enabled · {entries.filter(k => k.invalid).length} invalid</span>
                <input type="search" className="h-8 w-40 rounded-md border bg-background px-2 text-xs" value={filter} maxLength={4}
                    placeholder="Find last four" aria-label="Find last four" onChange={e => { setFilter(e.target.value); setPage(0); }} />
            </div>
            <p className="text-xs text-muted-foreground">Drag a key or use the arrows to change priority. Changes save automatically.</p>
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => {
                if (over) move(String(active.id), entries.findIndex(key => key.id === over.id));
            }}>
                <SortableContext items={rows} strategy={verticalListSortingStrategy}>
                    <ul className="divide-y">
                        {rows.map(key => (
                            <PriorityRow key={key.id} entry={key} position={entries.indexOf(key)} count={entries.length} busy={busy} move={move}>
                                <span className="font-mono tracking-wide">•••• {key.lastFour}</span>
                                <Badge variant={key.invalid ? "destructive" : "secondary"}>
                                    {key.invalid ? "Invalid" : !key.enabled ? "Disabled" : key === preferred ? "Preferred" : "Standby"}
                                </Badge>
                                <span className="text-muted-foreground">{formatDateTime(key.createdAt)}</span>
                                <div className="ml-auto flex items-center gap-1">
                                    {remove === key.id ? <>
                                        <Button size="xs" variant="ghost" disabled={busy} onClick={() => setRemove(null)}>Cancel</Button>
                                        <Button size="xs" variant="destructive" disabled={busy} onClick={() => change(() => geminiProjects.remove(key.id))}>Confirm removal</Button>
                                    </> : <>
                                        <Button size="xs" variant="outline" disabled={busy}
                                            onClick={() => change(() => geminiProjects.setEnabled(key.id, key.invalid || !key.enabled))}>
                                            {key.invalid ? "Re-enable" : key.enabled ? "Disable" : "Enable"}
                                        </Button>
                                        <Button size="icon-sm" variant="ghost" disabled={busy} aria-label={`Remove key ending in ${key.lastFour}`}
                                            onClick={() => setRemove(key.id)}><Trash2 /></Button>
                                    </>}
                                </div>
                            </PriorityRow>
                        ))}
                    </ul>
                </SortableContext>
            </DndContext>
            {!visible.length && <p className="text-xs text-muted-foreground">No matching keys.</p>}
            {pages > 1 && <div className="flex items-center justify-end gap-2 text-xs">
                <Button size="icon-sm" variant="outline" aria-label="Previous keys" disabled={!current} onClick={() => setPage(current - 1)}><ChevronLeft /></Button>
                {current + 1} of {pages}
                <Button size="icon-sm" variant="outline" aria-label="Next keys" disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}><ChevronRight /></Button>
            </div>}
        </>
    );
}

export function GeminiProjectsPanel({ query, hasSingleKey }: {
    query: ReturnType<typeof useGeminiProjects>;
    hasSingleKey: boolean;
}) {
    const keys = query.data ?? [];
    const usage = useQuery({
        queryKey: ["interviews", "gemini-usage"], queryFn: geminiProjects.usage,
        enabled: keys.length > 0, retry: false, gcTime: 0,
    });
    const [focus, setFocus] = useState("");
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");
    const projects = [...new Set(keys.map(key => key.projectId))].sort();
    const selected = keys.find(key => key.selected)?.projectId;
    const project = projects.includes(focus) ? focus : selected ?? projects[0];
    const entries = keys.filter(key => key.projectId === project);
    const models = usage.data?.filter(item => item.projectId === project) ?? [];
    const busy = saving || query.isFetching || usage.isFetching;

    async function refresh() {
        await Promise.all([query.refetch(), ...(keys.length ? [usage.refetch()] : [])]);
    }

    async function change(action: () => Promise<void>) {
        setSaving(true);
        setMessage("");
        try {
            await action();
            await refresh();
        } catch {
            setMessage("Could not update keys. Refresh the list and try again.");
        } finally {
            setSaving(false);
        }
    }

    return (
        <section className="space-y-3 rounded-xl border bg-muted/20 p-4" aria-label="Gemini API keys">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-semibold"><KeyRound className="size-4 text-primary" /> Gemini API keys</h3>
                <div className="flex items-center gap-2">
                    <Button size="icon-sm" variant="outline" disabled={busy} aria-label="Refresh key status" onClick={refresh}>
                        <RefreshCw className={cn(busy && "animate-spin")} />
                    </Button>
                    <GeminiKeyImport onImported={id => { setFocus(id); setMessage("Import processed. Existing keys were skipped."); void refresh(); }} />
                </div>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
                The first enabled, valid key has priority. Keys in the same Google Cloud project share quota. Rate limits pause requests for the affected model.
            </p>
            {message && <p role="status" className="text-sm">{message}</p>}
            {query.isError ? <p role="alert" className="text-sm text-destructive">Key list unavailable. Refresh to try again.</p>
                : query.isLoading ? <p className="text-xs">Loading keys…</p>
                : project && <>
                    <div className="flex flex-wrap items-center gap-2">
                        {projects.length > 1 && <select value={project} aria-label="View key group" className="h-9 min-w-0 max-w-full flex-1 rounded-md border bg-background px-2 text-sm"
                            onChange={event => setFocus(event.target.value)}>
                            {projects.map(id => <option key={id} value={id}>{id === personalKeys ? "Personal keys" : id}{selected === id ? " (selected)" : ""}</option>)}
                        </select>}
                        {selected !== project && <Button size="sm" variant="outline" disabled={busy || !entries.some(k => k.enabled && !k.invalid)}
                            onClick={() => change(() => geminiProjects.select(project))}>Use these keys</Button>}
                        {selected && hasSingleKey && <Button size="sm" variant="outline" disabled={busy}
                            onClick={() => change(() => geminiProjects.select(null))}>Use single key</Button>}
                    </div>
                    {selected === project && !entries.some(k => k.enabled && !k.invalid) &&
                        <p role="alert" className="text-sm text-destructive">This group has no usable key. Enable a valid key or select another source.</p>}
                    {usage.isError ? <p className="text-xs text-destructive">Usage unavailable. Refresh to try again.</p>
                        : usage.isLoading ? <p className="text-xs">Loading usage…</p>
                        : models.length ? models.map(item => <Usage key={item.model} item={item} />)
                        : <p className="text-xs">No usage recorded for these keys.</p>}
                    <p className="text-xs text-muted-foreground">
                        Local estimates only. Unknown limits are omitted.{" "}
                        <a href="https://aistudio.google.com/rate-limit" target="_blank" rel="noreferrer" className="text-primary underline">Check Google AI Studio</a>
                    </p>
                    {selected === project && <QuestionFallback key={"fallback-" + project} project={project} />}
                    <CredentialList key={project} entries={entries} busy={busy} change={change} />
                </>}
        </section>
    );
}
