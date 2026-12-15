import { TriangleAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import type { Credit } from "../types/interview.types";
import { formatDateTime } from "../utils/format";
import { formatUsd } from "../utils/money";

const PURPOSE_LABELS: Record<string, string> = {
    QUESTION: "Questions on the system keys",
    EVALUATION: "Reports",
    SPEECH: "Voice that reads the questions",
    DICTATION: "Dictation of the answers",
};

export function CreditPanel({ credit }: { credit: Credit }) {
    const empty = credit.enforced && credit.balanceUsd <= 0;
    return (
        <div className="space-y-4">
            {empty && (
                <Alert variant="destructive">
                    <TriangleAlert aria-hidden="true" />
                    <AlertTitle>You have no credit left</AlertTitle>
                    <AlertDescription>You cannot create or start an interview until an administrator gives you more. An interview already running is not cut.</AlertDescription>
                </Alert>
            )}
            {!credit.enforced && <p className="text-sm text-muted-foreground">Credit is not enforced on this server, so nothing is refused for lack of it.</p>}
            <dl className="grid grid-cols-3 gap-3 text-sm">
                <div><dt className="text-muted-foreground">Left</dt><dd className="text-lg font-semibold" aria-label="Credit left">{formatUsd(credit.balanceUsd)}</dd></div>
                <div><dt className="text-muted-foreground">Given</dt><dd className="text-lg">{formatUsd(credit.grantedUsd)}</dd></div>
                <div><dt className="text-muted-foreground">Spent</dt><dd className="text-lg">{formatUsd(credit.spentUsd)}</dd></div>
            </dl>
            {credit.spending.length > 0 && (
                <div>
                    <p className="mb-1 text-sm font-medium">What it was spent on</p>
                    <ul className="space-y-1 text-sm">
                        {credit.spending.map((line) => (
                            <li key={line.purpose} className="flex justify-between">
                                <span>{PURPOSE_LABELS[line.purpose] ?? line.purpose} <span className="text-muted-foreground">({line.calls} calls)</span></span>
                                <span>{formatUsd(line.costUsd)}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {credit.recentGrants.length > 0 && (
                <div>
                    <p className="mb-1 text-sm font-medium">Recent grants</p>
                    <ul className="space-y-1 text-sm">
                        {credit.recentGrants.map((grant) => (
                            <li key={`${grant.at}-${grant.amountUsd}`} className="flex justify-between">
                                <span>{formatDateTime(grant.at)}{grant.note ? ` · ${grant.note}` : ""}</span>
                                <span>{formatUsd(grant.amountUsd)}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}
