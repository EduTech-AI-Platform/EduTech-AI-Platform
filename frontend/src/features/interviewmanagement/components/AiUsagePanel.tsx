import { Info } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import type { AiUsage, AiUsagePurpose } from "../types/interview.types";
import { formatDateTime, formatTokens, formatUsd } from "../utils/format";

const PURPOSE_LABEL: Record<AiUsagePurpose, string> = {
    QUESTION: "Question",
    EVALUATION: "Report",
};

const EMPTY_TEXT = "No AI call yet. The first one is made when the candidate starts the interview.";
const PARTIAL_TEXT = "Some calls have no token count or no price for their model, so the totals only add what is known.";

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
    return (
        <div className="rounded-md border bg-slate-50 px-4 py-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-xl font-semibold tabular-nums">{value}</p>
            {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
    );
}

export function AiUsagePanel({ usage }: { usage: AiUsage }) {
    if (usage.calls.length === 0) {
        return <p className="text-sm text-muted-foreground">{EMPTY_TEXT}</p>;
    }
    return (
        <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
                <Stat label="AI calls" value={String(usage.callCount)} />
                <Stat
                    label="Tokens"
                    value={formatTokens(usage.inputTokens + usage.outputTokens)}
                    hint={`${formatTokens(usage.inputTokens)} in · ${formatTokens(usage.outputTokens)} out`}
                />
                <Stat label="Provider cost" value={formatUsd(usage.costUsd)} />
            </div>

            {!usage.complete && (
                <p className="flex items-start gap-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800" role="note">
                    <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    <span>{PARTIAL_TEXT}</span>
                </p>
            )}

            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>When</TableHead>
                        <TableHead>For</TableHead>
                        <TableHead>Model</TableHead>
                        <TableHead className="text-right">Tokens in</TableHead>
                        <TableHead className="text-right">Tokens out</TableHead>
                        <TableHead className="text-right">Cost</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {usage.calls.map((call, index) => (
                        <TableRow key={`${call.createdAt}-${index}`}>
                            <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(call.createdAt)}</TableCell>
                            <TableCell>{PURPOSE_LABEL[call.purpose]}</TableCell>
                            <TableCell>
                                <span className="font-medium">{call.modelCode}</span>
                                <span className="ml-1.5 text-xs text-muted-foreground">{call.providerCode}</span>
                            </TableCell>
                            <TableCell className="text-right tabular-nums">{formatTokens(call.inputTokens)}</TableCell>
                            <TableCell className="text-right tabular-nums">{formatTokens(call.outputTokens)}</TableCell>
                            <TableCell className="text-right tabular-nums">{formatUsd(call.costUsd)}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}
