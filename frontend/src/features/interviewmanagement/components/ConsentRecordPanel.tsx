import type { InterviewReport } from "../types/interview.types";
import { formatDateTime } from "../utils/format";

type Consents = NonNullable<InterviewReport["consents"]>;

export function ConsentRecordPanel({ consents }: { consents: Consents }) {
    if (consents.length === 0) {
        return <p className="text-sm text-muted-foreground">The candidate did not agree to anything before this interview started.</p>;
    }
    return (
        <ul className="space-y-3">
            {consents.map((consent) => (
                <li key={consent.code} className="rounded-lg border p-3 text-sm">
                    <p className="whitespace-pre-wrap">{consent.text}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Agreed on {formatDateTime(consent.givenAt)}</p>
                </li>
            ))}
        </ul>
    );
}
