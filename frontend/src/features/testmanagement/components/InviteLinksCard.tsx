import { inviteLinkApi } from "@/features/testmanagement/api/inviteLink.api";
import { CreateInviteLinkDialog } from "@/features/testmanagement/components/CreateInviteLinkDialog";
import type { InviteLinkDTO } from "@/features/testmanagement/types/inviteLink";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import { copyText } from "@/features/testmanagement/utils/invitation.utils";
import {
  formatLinkWindow,
  LINK_STATE_LABEL,
  linkState,
  type LinkState,
} from "@/features/testmanagement/utils/inviteLink.utils";
import { Button } from "@/shared/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { cn } from "@/shared/lib/utils";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Link2, Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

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

export function InviteLinksCard({
  assessmentId,
  published,
}: {
  assessmentId: string;
  published: boolean;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const [creating, setCreating] = useState(false);

  const linksQuery = useQuery({
    queryKey: ["invite-links", assessmentId],
    queryFn: () => inviteLinkApi.list(assessmentId),
  });
  const links = linksQuery.data ?? [];
  const canCreate = hasPermission("ASSESSMENT_UPDATE");

  const open = (linkId: string) =>
    navigate("/assessments/" + assessmentId + "/links/" + linkId);

  const copy = async (link: InviteLinkDTO) => {
    if (await copyText(link.link)) {
      toast.success("Link copied");
    } else {
      toast.error("Could not copy. Open the link and copy it by hand.");
    }
  };

  return (
    <Card>
      <CardHeader className="gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <CardTitle>Invite links</CardTitle>
          <CardDescription>
            {linksQuery.data
              ? links.length + (links.length === 1 ? " link" : " links") + ". "
              : ""}
            Candidates open a link and type their own name and email.
          </CardDescription>
        </div>
        {canCreate && (
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={!published}
              title={published ? undefined : "Publish the assessment first"}
              onClick={() => setCreating(true)}
            >
              <Plus className="h-4 w-4" /> Create link
            </Button>
          </div>
        )}
      </CardHeader>

      <CardContent className="p-0">
        {linksQuery.isLoading ? (
          <p className="p-6 text-sm text-muted-foreground">Loading links...</p>
        ) : linksQuery.isError ? (
          <div className="space-y-3 p-6">
            <p className="text-sm text-destructive">
              {getAssessmentErrorMessage(
                linksQuery.error,
                "Could not load the links.",
              )}
            </p>
            <Button variant="outline" onClick={() => linksQuery.refetch()}>
              Try again
            </Button>
          </div>
        ) : links.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Link2 className="size-5" />
            </span>
            <p className="font-medium">No links yet</p>
            <p className="text-sm text-muted-foreground">
              {published
                ? "Create a link and share it, or send it by email."
                : "Publish the assessment to create invite links."}
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead className="min-w-48 pl-6">Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="min-w-44">Time limit</TableHead>
                <TableHead className="text-center">Participants</TableHead>
                <TableHead>Created by</TableHead>
                <TableHead className="w-12 pr-6">
                  <span className="sr-only">Copy link</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {links.map((link) => (
                <TableRow
                  key={link.id}
                  className="cursor-pointer"
                  onClick={() => open(link.id)}
                >
                  <TableCell className="whitespace-normal py-3 pl-6">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        open(link.id);
                      }}
                      className="text-left font-medium hover:text-primary hover:underline"
                    >
                      {link.name}
                    </button>
                  </TableCell>
                  <TableCell>
                    <LinkStateLabel link={link} />
                  </TableCell>
                  <TableCell className="whitespace-normal text-sm">
                    {formatLinkWindow(link.startsAt, link.endsAt)}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {link.participantCount} / {link.maxParticipants}
                  </TableCell>
                  <TableCell className="text-sm">
                    {link.ownerName || "—"}
                  </TableCell>
                  <TableCell className="pr-6">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={"Copy link " + link.name}
                      onClick={(event) => {
                        event.stopPropagation();
                        void copy(link);
                      }}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <CreateInviteLinkDialog
        assessmentId={assessmentId}
        open={creating}
        onOpenChange={setCreating}
        onCreated={async (link) => {
          setCreating(false);
          toast.success("Created link " + link.name);
          await queryClient.invalidateQueries({
            queryKey: ["invite-links", assessmentId],
          });
          await queryClient.invalidateQueries({
            queryKey: ["candidate-hub", assessmentId],
          });
          navigate("/candidates/" + assessmentId);
        }}
      />
    </Card>
  );
}
