import { ArrowDownLeft, ArrowUpRight, Info, Receipt, TriangleAlert, Wallet } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Badge } from "@/shared/components/ui/badge";
import { Progress } from "@/shared/components/ui/progress";
import { cn } from "@/shared/lib/utils";
import type { Credit } from "../types/interview.types";
import { formatDateTime } from "../utils/format";
import { formatUsd } from "../utils/money";

const PURPOSE_LABELS: Record<string, string> = {
    QUESTION: "Questions on the system keys",
    EVALUATION: "Reports",
    SPEECH: "Voice that reads the questions",
    DICTATION: "Dictation of the answers",
    ELEVENLABS: "ElevenLabs voice",
    SIMLI: "Simli video avatar",
};

export function CreditPanel({ credit }: { credit: Credit }) {
    const availableUsd = credit.availableUsd ?? credit.balanceUsd;
    const reservedUsd = credit.reservedUsd ?? 0;
    const empty = credit.enforced && availableUsd <= 0;
    const spendRatio = credit.grantedUsd > 0 ? Math.min(100, Math.max(0, (credit.spentUsd / credit.grantedUsd) * 100)) : 0;
    const totalSpending = credit.spending.reduce((sum, line) => sum + Math.max(0, line.costUsd), 0);

    return (
        <div className="space-y-5">
            {empty && (
                <Alert variant="destructive">
                    <TriangleAlert aria-hidden="true" />
                    <AlertTitle>You have no credit left</AlertTitle>
                    <AlertDescription>
                        Premium services need available credit. Basic services remain subject to your interview allowance.
                    </AlertDescription>
                </Alert>
            )}

            {!credit.enforced && (
                <div className="flex items-start gap-2.5 rounded-lg border border-sky-200/80 bg-sky-50/70 px-3.5 py-2.5 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200">
                    <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    <p>Credit is not enforced on this server, so nothing is refused for lack of it.</p>
                </div>
            )}

            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                <div className={cn(
                    "rounded-xl border p-3.5",
                    empty
                        ? "border-rose-200 bg-rose-50/60 dark:border-rose-900/60 dark:bg-rose-950/30"
                        : "border-border/80 bg-muted/25",
                )}>
                    <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Left</dt>
                    <dd
                        aria-label="Credit left"
                        className={cn(
                            "mt-1 text-xl font-semibold tracking-tight tabular-nums",
                            credit.balanceUsd <= 0 && credit.enforced ? "text-rose-700 dark:text-rose-400" : "text-foreground",
                        )}
                    >
                        {formatUsd(credit.balanceUsd)}
                    </dd>
                </div>

                <div className="rounded-xl border border-border/80 bg-muted/25 p-3.5">
                    <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Available</dt>
                    <dd aria-label="Credit available" className="mt-1 text-xl font-semibold tracking-tight tabular-nums text-foreground">
                        {formatUsd(availableUsd)}
                    </dd>
                </div>

                <div className="rounded-xl border border-border/80 bg-muted/25 p-3.5">
                    <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        Reserved
                        {reservedUsd > 0 && (
                            <span className="size-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                        )}
                    </dt>
                    <dd aria-label="Credit reserved" className="mt-1 text-xl font-semibold tracking-tight tabular-nums text-foreground">
                        {formatUsd(reservedUsd)}
                    </dd>
                </div>

                <div className="rounded-xl border border-border/80 bg-background p-3.5">
                    <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Given</dt>
                    <dd className="mt-1 text-xl font-medium tracking-tight tabular-nums text-foreground">
                        {formatUsd(credit.grantedUsd)}
                    </dd>
                </div>

                <div className="col-span-2 rounded-xl border border-border/80 bg-background p-3.5 sm:col-span-1">
                    <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Spent</dt>
                    <dd className="mt-1 text-xl font-medium tracking-tight tabular-nums text-foreground">
                        {formatUsd(credit.spentUsd)}
                    </dd>
                </div>
            </dl>

            <div className="space-y-2 rounded-xl border border-border/70 bg-muted/20 px-4 py-3">
                <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">Credit utilization</span>
                    <span className="tabular-nums text-muted-foreground">
                        {Math.round(spendRatio)}% of granted balance used
                    </span>
                </div>
                <Progress value={spendRatio} className="h-1.5" />
                {credit.spending.some((entry) => entry.purpose === "SIMLI") && <p className="text-xs text-muted-foreground">
                    Previous video reservations may remain pending until the provider confirms billed usage.
                </p>}
            </div>

            {(credit.spending.length > 0 || credit.recentGrants.length > 0) && (
                <div className="grid gap-4 lg:grid-cols-2">
                    {credit.spending.length > 0 && (
                        <div className="rounded-xl border border-border/80 p-4">
                            <div className="mb-3 flex items-center justify-between">
                                <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                                    <Receipt className="size-4 text-muted-foreground" aria-hidden="true" />
                                    What it was spent on
                                </p>
                                <Badge variant="secondary" className="text-[11px] tabular-nums">
                                    {credit.spending.length} {credit.spending.length === 1 ? "category" : "categories"}
                                </Badge>
                            </div>
                            <ul className="space-y-3 text-sm">
                                {credit.spending.map((line) => {
                                    const share = totalSpending > 0 ? Math.round((Math.max(0, line.costUsd) / totalSpending) * 100) : 0;
                                    return (
                                        <li key={line.purpose} className="space-y-1">
                                            <div className="flex items-baseline justify-between gap-2">
                                                <span className="min-w-0 truncate text-foreground">
                                                    {PURPOSE_LABELS[line.purpose] ?? line.purpose}{" "}
                                                    <span className="text-xs text-muted-foreground">({line.calls} calls)</span>
                                                </span>
                                                <span className="shrink-0 font-medium tabular-nums text-foreground">
                                                    {formatUsd(line.costUsd)}
                                                </span>
                                            </div>
                                            <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
                                                <div
                                                    className="h-full rounded-full bg-primary/70 transition-all"
                                                    style={{ width: `${Math.max(share, line.costUsd > 0 ? 4 : 0)}%` }}
                                                />
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    )}

                    {credit.recentGrants.length > 0 && (
                        <div className="rounded-xl border border-border/80 p-4">
                            <div className="mb-3 flex items-center justify-between">
                                <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                                    <Wallet className="size-4 text-muted-foreground" aria-hidden="true" />
                                    Recent grants
                                </p>
                                <Badge variant="secondary" className="text-[11px] tabular-nums">
                                    {credit.recentGrants.length}
                                </Badge>
                            </div>
                            <ul className="divide-y divide-border/60 text-sm">
                                {credit.recentGrants.map((grant) => {
                                    const isDebit = grant.amountUsd < 0;
                                    return (
                                        <li
                                            key={`${grant.at}-${grant.amountUsd}`}
                                            className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                                        >
                                            <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
                                                <span
                                                    className={cn(
                                                        "flex size-6 shrink-0 items-center justify-center rounded-full",
                                                        isDebit
                                                            ? "bg-rose-500/10 text-rose-700 dark:text-rose-400"
                                                            : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
                                                    )}
                                                >
                                                    {isDebit
                                                        ? <ArrowUpRight className="size-3.5" aria-hidden="true" />
                                                        : <ArrowDownLeft className="size-3.5" aria-hidden="true" />}
                                                </span>
                                                <span className="truncate text-xs sm:text-sm">
                                                    {formatDateTime(grant.at)}
                                                    {grant.note ? ` · ${grant.note}` : ""}
                                                </span>
                                            </span>
                                            <span
                                                className={cn(
                                                    "shrink-0 font-medium tabular-nums",
                                                    isDebit ? "text-rose-700 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400",
                                                )}
                                            >
                                                {formatUsd(grant.amountUsd)}
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
