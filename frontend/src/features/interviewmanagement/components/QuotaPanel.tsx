import { InterviewerEmail } from "./InterviewerEmail";
import type { Interviewer } from "../hooks/useInterviewerEmail";
import { CalendarClock, CheckCircle2, Clock, Gauge, Layers, PlusCircle, SlidersHorizontal, TriangleAlert, UserCheck } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Progress } from "@/shared/components/ui/progress";
import { cn } from "@/shared/lib/utils";
import { interviewApi } from "../api/interview.api";
import type { InterviewQuota } from "../types/interview.types";

export function QuotaSummary({ quota }: { quota: InterviewQuota }) {
    const totalToday = Math.max(quota.dailyInterviews + quota.additionalInterviews, quota.usedToday + quota.remainingToday, 1);
    const usedPercent = Math.min(100, Math.round((quota.usedToday / totalToday) * 100));
    const exhausted = quota.remainingToday <= 0;

    return (
        <div className="space-y-4">
            <div className={cn(
                "rounded-xl border p-4",
                exhausted
                    ? "border-amber-200 bg-amber-50/60 dark:border-amber-900/60 dark:bg-amber-950/30"
                    : "border-border/80 bg-muted/25",
            )}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-foreground">
                        Remaining today:{" "}
                        <strong className={cn("text-lg font-semibold tabular-nums", exhausted ? "text-amber-700 dark:text-amber-400" : "text-foreground")}>
                            {quota.remainingToday}
                        </strong>
                    </p>
                    <Badge
                        variant="outline"
                        className={cn(
                            "tabular-nums text-xs",
                            exhausted
                                ? "border-amber-300 bg-amber-100/80 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300"
                                : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300",
                        )}
                    >
                        {quota.usedToday} / {totalToday} used today
                    </Badge>
                </div>
                <Progress value={usedPercent} className="mt-3 h-1.5" />
            </div>

            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-border/80 bg-background p-3">
                    <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        <Gauge className="size-3.5" aria-hidden="true" />
                        Daily base
                    </dt>
                    <dd className="mt-1 text-lg font-semibold tabular-nums text-foreground">{quota.dailyInterviews}</dd>
                    <p className="text-[11px] text-muted-foreground">Daily allowance</p>
                </div>

                <div className="rounded-xl border border-border/80 bg-background p-3">
                    <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        <PlusCircle className="size-3.5" aria-hidden="true" />
                        Bonus today
                    </dt>
                    <dd className="mt-1 text-lg font-semibold tabular-nums text-foreground">+{quota.additionalInterviews}</dd>
                    <p className="text-[11px] text-muted-foreground">Additional interviews</p>
                </div>

                <div className="rounded-xl border border-border/80 bg-background p-3">
                    <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        <Clock className="size-3.5" aria-hidden="true" />
                        Max duration
                    </dt>
                    <dd className="mt-1 text-lg font-semibold tabular-nums text-foreground">
                        {quota.maxMinutes} <span className="text-xs font-normal text-muted-foreground">min</span>
                    </dd>
                    <p className="text-[11px] text-muted-foreground">Per interview room</p>
                </div>

                <div className="rounded-xl border border-border/80 bg-background p-3">
                    <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        <Layers className="size-3.5" aria-hidden="true" />
                        Concurrency
                    </dt>
                    <dd className="mt-1 text-lg font-semibold tabular-nums text-foreground">{quota.maxConcurrent}</dd>
                    <p className="text-[11px] text-muted-foreground">Max concurrent rooms</p>
                </div>
            </dl>

            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <CalendarClock className="size-3.5 shrink-0" aria-hidden="true" />
                The daily allowance and additional interviews reset at midnight UTC.
            </p>
        </div>
    );
}

export function QuotaAdminPanel() {
    const client = useQueryClient();
    const [user, setUser] = useState<Interviewer | null>(null);
    const selected = user?.id ?? null;
    const [daily, setDaily] = useState<string | null>(null);
    const [minutes, setMinutes] = useState<string | null>(null);
    const [concurrent, setConcurrent] = useState<string | null>(null);
    const [additional, setAdditional] = useState("");
    const [note, setNote] = useState("");

    const quota = useQuery({
        queryKey: ["interviews", "quota", selected],
        queryFn: () => interviewApi.getUserQuota(selected!),
        enabled: selected !== null,
        retry: false,
    });
    const dailyValue = daily ?? String(quota.data?.dailyInterviews ?? "");
    const minutesValue = minutes ?? String(quota.data?.maxMinutes ?? "");
    const concurrentValue = concurrent ?? String(quota.data?.maxConcurrent ?? "");

    const refresh = () => client.invalidateQueries({ queryKey: ["interviews", "quota"] });
    const update = useMutation({
        mutationFn: () => interviewApi.updateUserQuota(selected!, {
            dailyInterviews: Number(dailyValue),
            maxMinutes: Number(minutesValue),
            maxConcurrent: Number(concurrentValue),
        }),
        onSuccess: refresh,
    });
    const grant = useMutation({
        mutationFn: () => interviewApi.grantQuota(selected!, Number(additional), note.trim()),
        onSuccess: async () => {
            setAdditional("");
            setNote("");
            await refresh();
        },
    });

    const valid = (value: string, max: number) =>
        value.trim() !== "" && Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= max;

    function choose(next: Interviewer | null) {
        setUser(next);
        setDaily(null);
        setMinutes(null);
        setConcurrent(null);
        setAdditional("");
        setNote("");
        update.reset();
        grant.reset();
    }

    return (
        <div className="space-y-5">
            <form onSubmit={event => event.preventDefault()} aria-label="Find interviewer quota"
                className="rounded-xl border border-border/80 bg-muted/20 p-4">
                <InterviewerEmail value={user} onSelect={choose} label="Interviewer email"
                    disabled={update.isPending || grant.isPending} />
            </form>

            {quota.isFetching && (
                <p role="status" className="text-sm text-muted-foreground">
                    Loading quota...
                </p>
            )}
            {quota.isError && (
                <div
                    role="alert"
                    className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                >
                    <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
                    Could not load quota. Check the email and try again.
                </div>
            )}

            {quota.data && selected !== null && (
                <div className="space-y-5 rounded-xl border border-border/90 bg-card p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
                        <div className="flex items-center gap-2">
                            <span className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary">
                                <UserCheck className="size-4" aria-hidden="true" />
                            </span>
                            <p className="text-sm font-semibold text-foreground">{user?.email}</p>
                        </div>
                        <Badge variant="outline" className="text-xs">Active policy</Badge>
                    </div>

                    <QuotaSummary quota={quota.data} />

                    <div className="grid gap-4 border-t border-border/70 pt-4">
                        <div className="space-y-3 rounded-xl border border-border/70 bg-muted/15 p-4">
                            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                <SlidersHorizontal className="size-3.5" aria-hidden="true" />
                                Standing policy limits
                            </div>
                            <form
                                aria-label="Configure quota"
                                onSubmit={(event) => { event.preventDefault(); update.mutate(); }}
                                className="grid gap-3 sm:grid-cols-3"
                            >
                                <label className="grid gap-1.5 text-xs font-medium text-foreground">
                                    Daily interviews
                                    <Input
                                        type="number"
                                        min={1}
                                        max={1000}
                                        value={dailyValue}
                                        onChange={(event) => setDaily(event.target.value)}
                                        className="bg-background tabular-nums"
                                    />
                                </label>
                                <label className="grid gap-1.5 text-xs font-medium text-foreground">
                                    Maximum minutes
                                    <Input
                                        type="number"
                                        min={1}
                                        max={180}
                                        value={minutesValue}
                                        onChange={(event) => setMinutes(event.target.value)}
                                        className="bg-background tabular-nums"
                                    />
                                </label>
                                <label className="grid gap-1.5 text-xs font-medium text-foreground">
                                    Maximum concurrent
                                    <Input
                                        type="number"
                                        min={1}
                                        max={100}
                                        value={concurrentValue}
                                        onChange={(event) => setConcurrent(event.target.value)}
                                        className="bg-background tabular-nums"
                                    />
                                </label>
                                <div className="flex items-center justify-end sm:col-span-3">
                                    <Button
                                        type="submit"
                                        size="sm"
                                        disabled={!valid(dailyValue, 1000) || !valid(minutesValue, 180) || !valid(concurrentValue, 100) || update.isPending}
                                    >
                                        Save quota
                                    </Button>
                                </div>
                            </form>
                            {update.isError && (
                                <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-400">
                                    Could not save quota. Please try again.
                                </p>
                            )}
                            {update.isSuccess && (
                                <p role="status" className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                                    Quota saved.
                                </p>
                            )}
                        </div>

                        <div className="space-y-3 rounded-xl border border-border/70 bg-muted/15 p-4">
                            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                <PlusCircle className="size-3.5" aria-hidden="true" />
                                One-day bonus grant
                            </div>
                            <form
                                aria-label="Grant additional interviews"
                                onSubmit={(event) => { event.preventDefault(); grant.mutate(); }}
                                className="grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-end"
                            >
                                <label className="grid gap-1.5 text-xs font-medium text-foreground">
                                    Additional interviews
                                    <Input
                                        type="number"
                                        min={1}
                                        max={10000}
                                        placeholder="e.g. 5"
                                        value={additional}
                                        onChange={(event) => setAdditional(event.target.value)}
                                        className="bg-background tabular-nums"
                                    />
                                </label>
                                <label className="grid gap-1.5 text-xs font-medium text-foreground">
                                    Quota grant note
                                    <Input
                                        maxLength={500}
                                        placeholder="Reason for bonus allocation..."
                                        value={note}
                                        onChange={(event) => setNote(event.target.value)}
                                        className="bg-background"
                                    />
                                </label>
                                <Button type="submit" size="sm" disabled={!valid(additional, 10000) || grant.isPending}>
                                    Grant interviews
                                </Button>
                            </form>
                            {grant.isError && (
                                <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-400">
                                    Could not grant interviews. Please try again.
                                </p>
                            )}
                            {grant.isSuccess && (
                                <p role="status" className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                                    Additional interviews granted.
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
