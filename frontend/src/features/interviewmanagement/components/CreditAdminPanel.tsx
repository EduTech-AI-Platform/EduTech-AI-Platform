import { InterviewerEmail } from "./InterviewerEmail";
import { useLedgerEmails, type Interviewer } from "../hooks/useInterviewerEmail";
import { Coins, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { cn } from "@/shared/lib/utils";
import type { CreditBalance } from "../types/interview.types";
import { formatUsd } from "../utils/money";

interface CreditAdminPanelProps {
    balances: CreditBalance[];
    busy: boolean;
    onGrant: (userId: number, amountUsd: number, note: string) => Promise<unknown>;
}

export function CreditAdminPanel({ balances, busy, onGrant }: CreditAdminPanelProps) {
    const [selected, setSelected] = useState<Interviewer | null>(null);
    const directory = useLedgerEmails(balances.map(line => line.userId));
    const [amount, setAmount] = useState("");
    const [note, setNote] = useState("");
    const user = selected?.id ?? 0;
    function choose(next: Interviewer | null) {
        setSelected(next);
        setAmount("");
        setNote("");
    }
    const dollars = Number(amount);
    const ready = Number.isInteger(user) && user > 0 && amount.trim() !== "" && Number.isFinite(dollars) && dollars !== 0;

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (!ready || busy) return;
        void onGrant(user, dollars, note.trim()).then(() => {
            setAmount("");
            setNote("");
        });
    };

    return (
        <div className="space-y-5">
            <form
                onSubmit={submit}
                aria-label="Give credit"
                className="space-y-3 rounded-xl border border-border/80 bg-muted/20 p-4"
            >
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <Coins className="size-3.5" aria-hidden="true" />
                        Adjust interviewer balance
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                        Positive adds credit · Negative deducts
                    </span>
                </div>
                <div className="grid gap-3 lg:grid-cols-[minmax(14rem,1.5fr)_8rem_1fr_auto] sm:items-end">
                    <InterviewerEmail label="Credit recipient email" value={selected} onSelect={choose} disabled={busy} />
                    <label className="grid gap-1.5 text-xs font-medium text-foreground">
                        Amount (USD)
                        <Input
                            inputMode="decimal"
                            value={amount}
                            placeholder="10 or -5"
                            onChange={(event) => setAmount(event.target.value)}
                            className="bg-background tabular-nums"
                        />
                    </label>
                    <label className="grid gap-1.5 text-xs font-medium text-foreground">
                        Note
                        <Input
                            value={note}
                            maxLength={200}
                            placeholder="Term budget or adjustment reason"
                            onChange={(event) => setNote(event.target.value)}
                            className="bg-background"
                        />
                    </label>
                    <Button type="submit" disabled={!ready || busy}>
                        Give credit
                    </Button>
                </div>
            </form>

            {balances.length > 0 && (
                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            <Users className="size-3.5" aria-hidden="true" />
                            Interviewer ledger ({balances.length})
                        </p>
                        <span className="text-[11px] text-muted-foreground">Select an email to adjust credit</span>
                    </div>
                    <div className="overflow-hidden rounded-xl border border-border/80">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-muted/35 hover:bg-muted/35">
                                    <TableHead>Email</TableHead>
                                    <TableHead className="text-right">Given</TableHead>
                                    <TableHead className="text-right">Spent</TableHead>
                                    <TableHead className="text-right">Left</TableHead>
                                    <TableHead className="w-24 text-right">Status</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {balances.map((line) => {
                                    const depleted = line.balanceUsd <= 0;
                                    const account = directory.data?.get(line.userId);
                                    const isSelected = user === line.userId;
                                    return (
                                        <TableRow
                                            key={line.userId}
                                            className={cn(
                                                "transition-colors",
                                                isSelected && "bg-primary/5",
                                            )}
                                        >
                                            <TableCell className="text-xs font-medium">
                                                {account ? <button type="button" disabled={busy || account.status !== "ACTIVE"}
                                                    className="text-primary hover:underline disabled:text-muted-foreground"
                                                    onClick={() => choose(account)}>{account.email}</button>
                                                    : directory.isPending ? "Loading…" : "Email unavailable"}
                                            </TableCell>
                                            <TableCell className="text-right tabular-nums text-muted-foreground">
                                                {formatUsd(line.grantedUsd)}
                                            </TableCell>
                                            <TableCell className="text-right tabular-nums text-muted-foreground">
                                                {formatUsd(line.spentUsd)}
                                            </TableCell>
                                            <TableCell
                                                className={cn(
                                                    "text-right font-medium tabular-nums",
                                                    depleted ? "text-rose-700 dark:text-rose-400" : "text-foreground",
                                                )}
                                            >
                                                {formatUsd(line.balanceUsd)}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Badge
                                                    variant="outline"
                                                    className={cn(
                                                        "text-[11px]",
                                                        depleted
                                                            ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
                                                            : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300",
                                                    )}
                                                >
                                                    {depleted ? "Depleted" : "Active"}
                                                </Badge>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </div>
                </div>
            )}
        </div>
    );
}
