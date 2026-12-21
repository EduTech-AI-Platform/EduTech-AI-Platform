import { useState } from "react";
import { Activity, RefreshCw } from "lucide-react";
import axiosInstance from "@/shared/api/axios";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";

type Capacity = { model: string; configured: number; available: number; waiting: number };
type Snapshot = {
    sampledAt: string;
    metrics: Record<string, number | null>;
    affectedModels: Record<string, Capacity[]>;
};

const money = (value: number) => value.toLocaleString("en-US", {
    style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 6,
});

export function InterviewOperations() {
    const [snapshot, setSnapshot] = useState<Snapshot>();
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);
    async function refresh() {
        setBusy(true);
        setFailed(false);
        try {
            const result = await axiosInstance.get<Snapshot>("/v1/interviewer-settings/ai/operations", { timeout: 12000 });
            setSnapshot(result.data);
        } catch {
            setSnapshot(undefined);
            setFailed(true);
        } finally {
            setBusy(false);
        }
    }

    const m = snapshot?.metrics;
    const cards = m ? [
        ["Live rooms", m.live, m.waiting + " waiting · " + m.delayed + " over 30s", m.delayed],
        ["Reports in progress", m.grading, m.review + " for review · " + m.overdue + " over 5 min", m.overdue],
        ["Pending emails", m.pending_mail, m.late_mail + " overdue · " + m.failed_mail + " failed in 24h", m.late_mail || m.failed_mail],
        ["Grading P95 · 24h", m.report_p95 == null ? "—" : m.report_p95 + "s", m.failed_reports + " failed reports in 24h", m.failed_reports],
        ["Recordings", ((m.retained_bytes ?? 0) / 1048576).toFixed(1) + " MiB", m.quiet_tracks + " live tracks silent for 2 min", m.quiet_tracks],
        ["Enabled system keys", (m.gemini ?? 0) + (m.qwen ?? 0), m.gemini + " Gemini · " + m.qwen + " Qwen", false],
        ["Credit held", money(m.held_usd ?? 0), m.long_holds + " past planned time by 30 min", m.long_holds],
        ["Credit settled · 24h", money(m.settled_usd ?? 0), "Charges to room owners", false],
        ["AI cost · 24h", money(m.ai_usd ?? 0), m.unpriced + " records without prices", m.unpriced],
    ] as const : [];

    return <Card id="admin-operations" className="scroll-mt-4 gap-0 py-0">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 py-5">
            <div>
                <CardTitle className="flex items-center gap-2 text-base"><Activity className="size-4" />Interview operations</CardTitle>
                <p className="mt-1 text-xs text-muted-foreground" role="status">
                    {busy ? "Loading snapshot…" : snapshot ? "Updated " + new Date(snapshot.sampledAt).toLocaleString() : "Check queues, recordings, keys and costs."}
                </p>
            </div>
            <Button variant="outline" disabled={busy} onClick={refresh}><RefreshCw className="size-4" />{snapshot ? "Refresh" : "Load snapshot"}</Button>
        </CardHeader>
        {failed && <p role="alert" className="px-6 pb-5 text-sm text-destructive">Snapshot unavailable. Try again.</p>}
        {snapshot && <CardContent className="space-y-3 pb-5">
            <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {cards.map(([title, value, detail, warning]) => <div key={title} className="rounded-lg border p-3">
                    <dt className="text-xs font-medium text-muted-foreground">{title}</dt>
                    <dd className="my-1 text-xl font-semibold tabular-nums">{value}</dd>
                    <dd className={warning ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>{detail}</dd>
                </div>)}
            </dl>
            {Object.entries(snapshot.affectedModels).flatMap(([provider, models]) => models.map(row =>
                <p key={provider + row.model} className="break-words rounded-lg border p-3 text-sm">
                    <strong>{provider} · {row.model}</strong> · {row.available}/{row.configured} available · {row.waiting} waiting
                </p>))}
            <p className="text-xs text-muted-foreground">Storage excludes encryption overhead. Mail reflects dispatch to the queue. AI costs include only metered usage.</p>
        </CardContent>}
    </Card>;
}
