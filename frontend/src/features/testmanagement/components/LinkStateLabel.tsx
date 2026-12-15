import type { InviteLinkDTO } from "@/features/testmanagement/types/inviteLink";
import {
  LINK_STATE_LABEL,
  linkState,
  type LinkState,
} from "@/features/testmanagement/utils/inviteLink.utils";
import { cn } from "@/shared/lib/utils";

const STATE_DOT: Record<LinkState, string> = {
  OPEN: "bg-emerald-500",
  UPCOMING: "bg-amber-500",
  EXPIRED: "bg-slate-400",
  REVOKED: "bg-red-500",
};

export function LinkStateLabel({ link }: { link: InviteLinkDTO }) {
  const state = linkState(link);
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <span
        aria-hidden="true"
        className={cn("size-2 rounded-full", STATE_DOT[state])}
      />
      {LINK_STATE_LABEL[state]}
    </span>
  );
}
