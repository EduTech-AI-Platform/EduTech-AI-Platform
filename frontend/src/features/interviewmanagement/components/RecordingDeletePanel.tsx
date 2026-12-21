import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/shared/components/ui/button";

interface RecordingDeletePanelProps {
    busy: boolean;
    onDelete: () => void;
}

export function RecordingDeletePanel({ busy, onDelete }: RecordingDeletePanelProps) {
    const [confirming, setConfirming] = useState(false);

    if (!confirming) {
        return (
            <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => setConfirming(true)}>
                <Trash2 aria-hidden="true" /> Delete the recording
            </Button>
        );
    }
    return (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>Delete the recording for good? The transcript and the report stay.</span>
            <span className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setConfirming(false)}>Keep it</Button>
                <Button size="sm" variant="destructive" disabled={busy} onClick={onDelete}>Yes, delete it</Button>
            </span>
        </div>
    );
}
