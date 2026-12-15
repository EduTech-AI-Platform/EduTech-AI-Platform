import { inviteLinkApi } from "@/features/testmanagement/api/inviteLink.api";
import type { CandidateMemberDTO } from "@/features/testmanagement/types/candidateGroup";
import type { LinkInvitationResultDTO } from "@/features/testmanagement/types/inviteLink";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import {
  browserTimeZone,
  describeEmail,
  describeSend,
  MAIL_POLL_MS,
} from "@/features/testmanagement/utils/invitation.utils";
import {
  countWithLiveLink,
  INVITE_BLOCK_LABEL,
  inviteBlock,
  invitableIds,
  notYetEmailedIds,
  sentSummary,
} from "@/features/testmanagement/utils/linkInvitation.utils";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { cn } from "@/shared/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

const NOTE_TONE = {
  info: "text-muted-foreground",
  good: "text-emerald-700",
  bad: "text-destructive",
} as const;

function EmailCell({ member }: { member: CandidateMemberDTO }) {
  const note = describeEmail(member);
  if (!note) {
    return <span className="text-muted-foreground">Not sent yet</span>;
  }
  return (
    <span className={cn(NOTE_TONE[note.tone])} title={note.hint}>
      {note.text}
    </span>
  );
}

export function SendInvitationsDialog({
  assessmentId,
  linkId,
  open,
  onOpenChange,
}: {
  assessmentId: string;
  linkId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const participantsKey = [
    "invite-links",
    assessmentId,
    linkId,
    "participants",
  ];
  const participantsQuery = useQuery({
    queryKey: participantsKey,
    queryFn: () => inviteLinkApi.participants(assessmentId, linkId),
    enabled: open,
    refetchInterval: open ? MAIL_POLL_MS : false,
  });
  const members = participantsQuery.data ?? [];
  const [chosenIds, setChosenIds] = useState<string[] | null>(null);
  const [sent, setSent] = useState<LinkInvitationResultDTO | null>(null);
  const selected = chosenIds ?? notYetEmailedIds(members);
  const invitable = invitableIds(members);
  const timeZone = browserTimeZone();

  const send = useMutation({
    mutationFn: () =>
      inviteLinkApi.sendInvitations(assessmentId, linkId, {
        memberIds: selected,
        timeZone,
      }),
    onSuccess: async (result) => {
      setSent(result);
      await queryClient.invalidateQueries({ queryKey: participantsKey });
      setChosenIds(null);
    },
  });

  const toggle = (id: string, checked: boolean) =>
    setChosenIds(
      checked ? [...selected, id] : selected.filter((chosen) => chosen !== id),
    );

  const allChecked =
    invitable.length > 0 && selected.length === invitable.length;
  const headerChecked = allChecked
    ? true
    : selected.length > 0
      ? "indeterminate"
      : false;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100vh-2rem)] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Send invitations</DialogTitle>
          <DialogDescription>
            Each student gets an email with a personal link. The link opens the
            exam straight away, with no entry code.
          </DialogDescription>
        </DialogHeader>

        {participantsQuery.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : participantsQuery.isError ? (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-destructive">
              {getAssessmentErrorMessage(
                participantsQuery.error,
                "Could not load the students.",
              )}
            </p>
            <Button
              variant="outline"
              onClick={() => participantsQuery.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    aria-label="Select all students"
                    checked={headerChecked}
                    disabled={invitable.length === 0}
                    onCheckedChange={(checked) =>
                      setChosenIds(checked === true ? invitable : [])
                    }
                  />
                </TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Invitation email</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((member) => {
                const block = inviteBlock(member);
                return (
                  <TableRow key={member.id}>
                    <TableCell>
                      <Checkbox
                        aria-label={"Select " + member.fullName}
                        checked={selected.includes(member.id)}
                        disabled={block !== null}
                        onCheckedChange={(checked) =>
                          toggle(member.id, checked === true)
                        }
                      />
                    </TableCell>
                    <TableCell className="font-medium">
                      {member.fullName}
                    </TableCell>
                    <TableCell>{member.email}</TableCell>
                    <TableCell>
                      {block ? (
                        <span className="text-muted-foreground">
                          {INVITE_BLOCK_LABEL[block]}
                        </span>
                      ) : (
                        <EmailCell member={member} />
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}

        {selected.length > 0 && (
          <p className="text-sm text-muted-foreground">
            {describeSend(
              selected.length,
              countWithLiveLink(members, selected),
              timeZone,
            )}
          </p>
        )}
        {sent && (
          <p role="status" className="text-sm font-medium">
            {sentSummary(sent)}
          </p>
        )}
        {send.isError && (
          <p role="alert" className="text-sm text-destructive">
            {getAssessmentErrorMessage(
              send.error,
              "Could not send the invitations.",
            )}
          </p>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button
            disabled={selected.length === 0 || send.isPending}
            onClick={() => send.mutate()}
          >
            {send.isPending
              ? "Sending..."
              : "Send to " +
                selected.length +
                (selected.length === 1 ? " student" : " students")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
