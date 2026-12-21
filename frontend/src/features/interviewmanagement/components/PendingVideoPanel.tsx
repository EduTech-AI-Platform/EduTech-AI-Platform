import { CheckCircle2, Clock, RefreshCw, TriangleAlert, Video } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { interviewApi } from "../api/interview.api";
import type { PendingVideoReconciliation } from "../types/interview.types";
import { formatDateTime } from "../utils/format";

function ReconciliationRow({ lease, onReconciled }: { lease: PendingVideoReconciliation; onReconciled: () => void }) {
    const client = useQueryClient();
    const [seconds, setSeconds] = useState("");
    const [note, setNote] = useState("");
    const valid = seconds.trim() !== ""
        && Number.isFinite(Number(seconds))
        && Number(seconds) >= 0
        && Number(seconds) <= 86400
        && note.trim().length > 0;

    const reconcile = useMutation({
        mutationFn: () => interviewApi.reconcileVideo(lease.lease_id, Number(seconds), note.trim()),
        onSuccess: async () => {
            await client.invalidateQueries({ queryKey: ["interviews", "credit"] });
            await client.invalidateQueries({ queryKey: ["interviews", "credits"] });
            onReconciled();
        },
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (valid) reconcile.mutate();
    };

    return (
        <li className="space-y-3 rounded-xl border border-border/80 bg-background p-4 text-sm shadow-2xs">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                    <p className="font-mono text-xs font-medium text-foreground">
                        Interview: {lease.session_id} · Owner: {lease.owner_key}
                    </p>
                    <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock className="size-3.5 shrink-0" aria-hidden="true" />
                        Lease issued: {formatDateTime(lease.issued_at)} · Ends: {formatDateTime(lease.ends_at)}
                    </p>
                </div>
                <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300">
                    Pending audit
                </Badge>
            </div>

            <form
                onSubmit={submit}
                aria-label={`Reconcile video ${lease.lease_id}`}
                className="grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-end"
            >
                <label className="grid gap-1.5 text-xs font-medium text-foreground">
                    Billed seconds
                    <Input
                        type="number"
                        min={0}
                        max={86400}
                        step="any"
                        placeholder="0 - 86400"
                        value={seconds}
                        onChange={(event) => setSeconds(event.target.value)}
                        className="tabular-nums"
                    />
                </label>
                <label className="grid gap-1.5 text-xs font-medium text-foreground">
                    Audit note
                    <Input
                        required
                        maxLength={500}
                        placeholder="Verified against Simli usage dashboard"
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                    />
                </label>
                <Button type="submit" size="sm" disabled={!valid || reconcile.isPending}>
                    Reconcile
                </Button>
            </form>

            {reconcile.isError && (
                <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                >
                    <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    Reconciliation failed. The room must have ended and the lease must have ended at least 330 seconds ago. Check the provider usage and try again.
                </div>
            )}
        </li>
    );
}

export function PendingVideoPanel() {
    const pending = useMutation({ mutationFn: () => interviewApi.pendingVideo() });

    return (
        <section
            aria-label="Pending video reservations"
            className="mb-6 space-y-3.5 rounded-xl border border-amber-200/80 bg-amber-50/40 p-4 dark:border-amber-900/60 dark:bg-amber-950/20"
        >
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-100/80 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950 dark:text-amber-300">
                        <Video className="size-4" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-foreground">Pending Simli reservations</h3>
                            {pending.isSuccess && (
                                <Badge variant="secondary" className="text-[11px] tabular-nums">
                                    {pending.data.length} pending
                                </Badge>
                            )}
                        </div>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                            Check the provider dashboard before entering billed seconds. Enter zero only when the provider confirms the session was not used. Reconcile after the room ends and at least 330 seconds after the lease ends.
                        </p>
                    </div>
                </div>

                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={pending.isPending}
                    onClick={() => pending.mutate()}
                    className="shrink-0 gap-1.5 bg-background"
                >
                    <RefreshCw className={pending.isPending ? "size-3.5 animate-spin" : "size-3.5"} aria-hidden="true" />
                    Load pending video
                </Button>
            </div>

            {pending.isError && (
                <div
                    role="alert"
                    className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                >
                    <TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" />
                    Could not load pending reservations. Try again.
                </div>
            )}

            {pending.isSuccess && pending.data.length === 0 && (
                <p className="flex items-center gap-1.5 rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
                    No pending video reservations.
                </p>
            )}

            {pending.data && pending.data.length > 0 && (
                <ul className="space-y-3">
                    {pending.data.map((lease) => (
                        <ReconciliationRow key={lease.lease_id} lease={lease} onReconciled={() => pending.mutate()} />
                    ))}
                </ul>
            )}
        </section>
    );
}
