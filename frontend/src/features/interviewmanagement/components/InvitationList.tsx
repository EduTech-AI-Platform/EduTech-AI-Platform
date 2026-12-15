import { Badge } from "@/shared/components/ui/badge";
import type { Invitation } from "../types/interview.types";
import { formatDateTime } from "../utils/format";

const INVITATION_LABELS: Record<Invitation["status"], string> = {
    PENDING: "Waiting to be mailed",
    ACTIVE: "Active",
    USED: "Used by the candidate",
    REVOKED: "Replaced or withdrawn",
    EXPIRED: "Expired",
};

const MAIL_LABELS: Record<Invitation["mailStatus"], string> = {
    PENDING: "Mail pending",
    QUEUED: "Mail sent",
    FAILED: "Mail failed",
    SKIPPED: "Mail skipped",
};

export function InvitationList({ invitations }: { invitations: Invitation[] }) {
    if (invitations.length === 0) {
        return <p className="text-sm text-muted-foreground">No invitations yet.</p>;
    }
    return (
        <ul className="space-y-2">
            {invitations.map((invitation) => (
                <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm">
                    <div>
                        <p className="font-medium">{INVITATION_LABELS[invitation.status]}</p>
                        <p className="text-xs text-muted-foreground">
                            Created {formatDateTime(invitation.createdAt)} · valid until {formatDateTime(invitation.expiresAt)}
                        </p>
                        {invitation.mailError && <p className="text-xs text-rose-700">{invitation.mailError}</p>}
                    </div>
                    <Badge variant="outline">{MAIL_LABELS[invitation.mailStatus]}</Badge>
                </li>
            ))}
        </ul>
    );
}
