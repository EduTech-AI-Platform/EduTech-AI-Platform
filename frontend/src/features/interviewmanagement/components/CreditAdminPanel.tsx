import { useState, type FormEvent } from "react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import type { CreditBalance } from "../types/interview.types";
import { formatUsd } from "../utils/money";

interface CreditAdminPanelProps {
    balances: CreditBalance[];
    busy: boolean;
    onGrant: (userId: number, amountUsd: number, note: string) => Promise<unknown>;
}

export function CreditAdminPanel({ balances, busy, onGrant }: CreditAdminPanelProps) {
    const [userId, setUserId] = useState("");
    const [amount, setAmount] = useState("");
    const [note, setNote] = useState("");
    const user = Number(userId);
    const dollars = Number(amount);
    const ready = Number.isInteger(user) && user > 0 && amount.trim() !== "" && Number.isFinite(dollars) && dollars !== 0;

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (!ready) return;
        void onGrant(user, dollars, note.trim()).then(() => {
            setAmount("");
            setNote("");
        });
    };

    return (
        <div className="space-y-4">
            <form onSubmit={submit} aria-label="Give credit" className="grid gap-3 sm:grid-cols-[8rem_8rem_1fr_auto] sm:items-end">
                <label className="grid gap-1 text-sm font-medium">User id
                    <Input inputMode="numeric" value={userId} onChange={(event) => setUserId(event.target.value)} />
                </label>
                <label className="grid gap-1 text-sm font-medium">Amount (USD)
                    <Input inputMode="decimal" value={amount} placeholder="10 or -5" onChange={(event) => setAmount(event.target.value)} />
                </label>
                <label className="grid gap-1 text-sm font-medium">Note
                    <Input value={note} maxLength={200} onChange={(event) => setNote(event.target.value)} />
                </label>
                <Button type="submit" disabled={!ready || busy}>Give credit</Button>
            </form>
            {balances.length > 0 && (
                <table className="w-full text-sm">
                    <thead><tr className="text-left text-muted-foreground"><th className="py-1">User</th><th>Given</th><th>Spent</th><th>Left</th></tr></thead>
                    <tbody>
                        {balances.map((line) => (
                            <tr key={line.userId} className="border-t">
                                <td className="py-1">{line.userId}</td>
                                <td>{formatUsd(line.grantedUsd)}</td>
                                <td>{formatUsd(line.spentUsd)}</td>
                                <td className={line.balanceUsd <= 0 ? "font-medium text-rose-700" : ""}>{formatUsd(line.balanceUsd)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
}
