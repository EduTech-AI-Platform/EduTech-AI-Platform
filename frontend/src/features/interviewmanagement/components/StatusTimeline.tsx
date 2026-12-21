import { actorLabel, formatDateTime } from "../utils/format";
import { STATUS_PRESENTATION } from "../constants/interview.constants";
import type { StatusChange } from "../types/interview.types";

export function StatusTimeline({ history }: { history: StatusChange[] }) {
    return (
        <ol className="relative space-y-4 border-l pl-5">
            {history.map((change) => (
                <li key={change.sequenceNumber} className="relative">
                    <span className="absolute -left-[1.6rem] top-1.5 size-2.5 rounded-full bg-emerald-600" aria-hidden="true" />
                    <p className="text-sm font-medium">{STATUS_PRESENTATION[change.toStatus].label}</p>
                    <p className="text-xs text-muted-foreground">
                        {formatDateTime(change.changedAt)} · {actorLabel(change.actor.key)}
                    </p>
                    {change.reason && <p className="mt-0.5 text-xs text-slate-600">"{change.reason}"</p>}
                </li>
            ))}
        </ol>
    );
}
