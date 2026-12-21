import { Check, RotateCcw, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";
import { REVIEW_COMMENT_MAX_LENGTH } from "../constants/interview.constants";

interface ReviewPanelProps {
    requiresScores?: boolean;
    busy: boolean;
    onApprove: () => void;
    onReject: (reason: string) => void;
}

export function ReviewPanel({ requiresScores, busy, onApprove, onReject }: ReviewPanelProps) {
    const [reason, setReason] = useState("");
    const trimmed = reason.trim();

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
                <Button disabled={busy || requiresScores} onClick={onApprove}>
                    <Check aria-hidden="true" /> Approve
                </Button>
            </div>
            <div className="space-y-2 border-t pt-3">
                <label htmlFor="reject-reason" className="text-sm font-medium">Reason for rejecting</label>
                <Textarea
                    id="reject-reason"
                    value={reason}
                    maxLength={REVIEW_COMMENT_MAX_LENGTH}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder="A reason is required. It is kept in the history."
                />
                <p className="text-right text-xs text-muted-foreground">{reason.length}/{REVIEW_COMMENT_MAX_LENGTH}</p>
                <Button variant="outline" disabled={busy || trimmed.length === 0} onClick={() => onReject(trimmed)}>
                    <X aria-hidden="true" /> Reject
                </Button>
            </div>
        </div>
    );
}

export function ReopenPanel({ busy, onReopen }: { busy: boolean; onReopen: () => void }) {
    return (
        <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
                The system approved this report because the AI raised no concern. If you disagree, reopen it to decide yourself.
            </p>
            <Button variant="outline" disabled={busy} onClick={onReopen}>
                <RotateCcw aria-hidden="true" /> Reopen for review
            </Button>
        </div>
    );
}
