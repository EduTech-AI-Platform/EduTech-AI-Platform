import { candidateGroupApi } from "@/features/testmanagement/api/candidateGroup.api";
import { ConfirmActionDialog } from "@/features/testmanagement/components/ConfirmActionDialog";
import { InvitationLinksDialog } from "@/features/testmanagement/components/InvitationLinksDialog";
import type {
  CandidateGroupDTO,
  CandidateMemberDTO,
  InvitationStatus,
  IssuedInvitation,
  ScoreStatus,
} from "@/features/testmanagement/types/candidateGroup";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import {
  ATTEMPT_LABEL,
  attemptState,
  type AttemptState,
  formatAttemptCount,
  formatDateTime,
  GRADE_POLL_MS,
  INVITATION_LABEL,
  scoreView,
} from "@/features/testmanagement/utils/candidateGroup.utils";
import {
  browserTimeZone,
  describeEmail,
  describeIssue,
  describeSend,
  MAIL_POLL_MS,
} from "@/features/testmanagement/utils/invitation.utils";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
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
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, Mail, RotateCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

type Action =
  | { kind: "issue"; ids: string[] }
  | { kind: "send"; ids: string[] }
  | { kind: "revoke"; member: CandidateMemberDTO }
  | { kind: "remove"; member: CandidateMemberDTO };

const INVITATION_VARIANT = {
  NOT_INVITED: "outline",
  INVITED: "default",
  REVOKED: "secondary",
} as const satisfies Record<InvitationStatus, string>;

const ATTEMPT_VARIANT = {
  NOT_STARTED: "outline",
  IN_PROGRESS: "default",
  SUBMITTED: "secondary",
  TIMED_OUT: "outline",
} as const satisfies Record<AttemptState, string>;

const SCORE_VARIANT = {
  NOT_GRADED: "outline",
  PENDING_MANUAL: "outline",
  DRAFT: "secondary",
  REVIEWED: "default",
  RELEASED: "default",
  UNAVAILABLE: "outline",
} as const satisfies Record<ScoreStatus, string>;

const EMAIL_TONE = {
  info: "text-muted-foreground",
  good: "text-green-700",
  bad: "text-destructive",
} as const;

function EmailNote({ member }: { member: CandidateMemberDTO }) {
  const note = describeEmail(member);
  if (!note) return null;
  return (
    <p
      title={note.hint}
      className={
        "mt-1 flex items-center gap-1 text-xs " + EMAIL_TONE[note.tone]
      }
    >
      <Mail className="h-3 w-3" /> {note.text}
    </p>
  );
}

function AttemptCell({
  member,
  maxAttempts,
}: {
  member: CandidateMemberDTO;
  maxAttempts?: number | null;
}) {
  const state = attemptState(member);
  if (state === "NOT_STARTED") {
    return (
      <span className="text-muted-foreground">{ATTEMPT_LABEL[state]}</span>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <span>{formatAttemptCount(member.attemptsUsed, maxAttempts)}{maxAttempts == null ? " used · Unlimited" : ""}</span>
      <Badge variant={ATTEMPT_VARIANT[state]}>{ATTEMPT_LABEL[state]}</Badge>
    </div>
  );
}

function ScoreCell({ member }: { member: CandidateMemberDTO }) {
  const view = scoreView(member);
  return (
    <span
      title={view.scoreTitle}
      className={view.score === "—" ? "text-muted-foreground" : "font-medium"}
    >
      {view.score}
    </span>
  );
}

function ScoreStatusCell({ member }: { member: CandidateMemberDTO }) {
  const view = scoreView(member);
  if (!member.scoreStatus || !view.status) {
    return <span className="text-muted-foreground">—</span>;
  }
  return (
    <Badge variant={SCORE_VARIANT[member.scoreStatus]} title={view.statusTitle}>
      {view.status}
    </Badge>
  );
}

export function CandidateMembersCard({ group }: { group: CandidateGroupDTO }) {
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [action, setAction] = useState<Action | null>(null);
  const [links, setLinks] = useState<IssuedInvitation[] | null>(null);

  const membersQuery = useQuery({
    queryKey: ["candidate-groups", group.id, "members"],
    queryFn: () => candidateGroupApi.getMembers(group.id),
    refetchInterval: (query) => {
      const data = query.state.data;
      if (data?.some((member) => member.emailStatus === "PENDING")) {
        return MAIL_POLL_MS;
      }
      if (data?.some((member) => member.scoreStatus === "NOT_GRADED")) {
        return GRADE_POLL_MS;
      }
      return false;
    },
  });
  const members = membersQuery.data ?? [];
  const chosen = members.filter((member) => selected.has(member.id));
  const ended = group.phase === "ENDED";
  const canInvite = hasPermission("ASSESSMENT_UPDATE") && !ended;
  const canRemove = hasPermission("ASSESSMENT_DELETE") && !ended;

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["candidate-groups"] });

  const issue = useMutation({
    mutationFn: (ids: string[]) =>
      candidateGroupApi.issueInvitations(group.id, ids),
    onSuccess: async (result) => {
      setAction(null);
      setSelected(new Set());
      setLinks(result.invitations);
      await refresh();
    },
  });

  const send = useMutation({
    mutationFn: (ids: string[]) =>
      candidateGroupApi.sendInvitations(group.id, ids, browserTimeZone()),
    onSuccess: async (result) => {
      setAction(null);
      setSelected(new Set());
      toast.success(
        result.scheduled === 1
          ? "1 email is being sent"
          : result.scheduled + " emails are being sent",
      );
      await refresh();
    },
  });

  const revoke = useMutation({
    mutationFn: (member: CandidateMemberDTO) =>
      candidateGroupApi.revokeInvitation(group.id, member.id),
    onSuccess: async (_, member) => {
      setAction(null);
      toast.success("Revoked the link of " + member.fullName);
      await refresh();
    },
  });

  const remove = useMutation({
    mutationFn: (member: CandidateMemberDTO) =>
      candidateGroupApi.removeMember(group.id, member.id),
    onSuccess: async (_, member) => {
      setAction(null);
      toast.success("Removed " + member.fullName);
      await refresh();
    },
  });

  const start = (next: Action) => {
    issue.reset();
    send.reset();
    revoke.reset();
    remove.reset();
    setAction(next);
  };

  const toggle = (id: string, checked: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });

  const toggleAll = (checked: boolean) =>
    setSelected(
      checked ? new Set(members.map((member) => member.id)) : new Set(),
    );

  const confirm = (() => {
    if (action?.kind === "issue") {
      const live = members.filter(
        (member) =>
          action.ids.includes(member.id) &&
          member.invitationStatus === "INVITED",
      ).length;
      return {
        title: "Create invitation links",
        description: describeIssue(action.ids.length, live),
        confirmLabel: "Create links",
        pendingLabel: "Creating...",
        destructive: false,
        pending: issue.isPending,
        error: issue.isError
          ? getAssessmentErrorMessage(
              issue.error,
              "Could not create the links.",
            )
          : null,
        run: () => issue.mutate(action.ids),
      };
    }
    if (action?.kind === "send") {
      const live = members.filter(
        (member) =>
          action.ids.includes(member.id) &&
          member.invitationStatus === "INVITED",
      ).length;
      return {
        title: "Send invitation emails",
        description: describeSend(action.ids.length, live, browserTimeZone()),
        confirmLabel: "Send emails",
        pendingLabel: "Sending...",
        destructive: false,
        pending: send.isPending,
        error: send.isError
          ? getAssessmentErrorMessage(send.error, "Could not send the emails.")
          : null,
        run: () => send.mutate(action.ids),
      };
    }
    if (action?.kind === "revoke") {
      return {
        title: "Revoke invitation",
        description:
          "Revoke the link of " +
          action.member.fullName +
          "? They will no longer be able to open it.",
        confirmLabel: "Revoke",
        pendingLabel: "Revoking...",
        destructive: true,
        pending: revoke.isPending,
        error: revoke.isError
          ? getAssessmentErrorMessage(
              revoke.error,
              "Could not revoke the link.",
            )
          : null,
        run: () => revoke.mutate(action.member),
      };
    }
    if (action?.kind === "remove") {
      return {
        title: "Remove candidate",
        description:
          "Remove " +
          action.member.fullName +
          " (" +
          action.member.email +
          ") from this group?",
        confirmLabel: "Remove",
        pendingLabel: "Removing...",
        destructive: true,
        pending: remove.isPending,
        error: remove.isError
          ? getAssessmentErrorMessage(
              remove.error,
              "Could not remove the candidate.",
            )
          : null,
        run: () => remove.mutate(action.member),
      };
    }
    return null;
  })();

  return (
    <>
      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <CardTitle>Candidates</CardTitle>
            <CardDescription>
              {membersQuery.data
                ? members.length +
                  (members.length === 1 ? " candidate" : " candidates")
                : "Invitations, attempts and scores of this group."}
            </CardDescription>
          </div>
          {canInvite && chosen.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() =>
                  start({
                    kind: "send",
                    ids: chosen.map((member) => member.id),
                  })
                }
              >
                Send emails ({chosen.length})
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  start({
                    kind: "issue",
                    ids: chosen.map((member) => member.id),
                  })
                }
              >
                Create links ({chosen.length})
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent className="p-0">
          {membersQuery.isLoading ? (
            <p className="p-6 text-sm text-muted-foreground">
              Loading candidates...
            </p>
          ) : membersQuery.isError ? (
            <div className="space-y-3 p-6">
              <p className="text-sm text-destructive">
                {getAssessmentErrorMessage(
                  membersQuery.error,
                  "Could not load the candidates.",
                )}
              </p>
              <Button variant="outline" onClick={() => membersQuery.refetch()}>
                Try again
              </Button>
            </div>
          ) : members.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              No candidates yet. Use “+ Add candidates” to paste a list.
            </p>
          ) : (
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  {canInvite && (
                    <TableHead className="w-10 pl-5">
                      <Checkbox
                        aria-label="Select all candidates"
                        checked={
                          chosen.length === members.length
                            ? true
                            : chosen.length > 0
                              ? "indeterminate"
                              : false
                        }
                        onCheckedChange={(checked) =>
                          toggleAll(checked === true)
                        }
                      />
                    </TableHead>
                  )}
                  <TableHead className={canInvite ? "" : "pl-5"}>
                    Full name
                  </TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Invitation</TableHead>
                  <TableHead>Attempt</TableHead>
                  <TableHead>Submitted at</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Score status</TableHead>
                  <TableHead className="pr-5" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => (
                  <TableRow key={member.id}>
                    {canInvite && (
                      <TableCell className="pl-5">
                        <Checkbox
                          aria-label={"Select " + member.fullName}
                          checked={selected.has(member.id)}
                          onCheckedChange={(checked) =>
                            toggle(member.id, checked === true)
                          }
                        />
                      </TableCell>
                    )}
                    <TableCell
                      className={"font-medium " + (canInvite ? "" : "pl-5")}
                    >
                      {member.fullName}
                    </TableCell>
                    <TableCell>{member.email}</TableCell>
                    <TableCell>
                      <Badge
                        variant={INVITATION_VARIANT[member.invitationStatus]}
                      >
                        {INVITATION_LABEL[member.invitationStatus]}
                      </Badge>
                      {member.invitationStatus === "INVITED" && (
                        <span className="ml-2 text-xs text-muted-foreground">
                          until {formatDateTime(member.invitationExpiresAt)}
                        </span>
                      )}
                      <EmailNote member={member} />
                    </TableCell>
                    <TableCell>
                      <AttemptCell
                        member={member}
                        maxAttempts={group.maxAttempts}
                      />
                    </TableCell>
                    <TableCell>
                      {formatDateTime(member.lastSubmittedAt)}
                    </TableCell>
                    <TableCell>
                      <ScoreCell member={member} />
                    </TableCell>
                    <TableCell>
                      <ScoreStatusCell member={member} />
                    </TableCell>
                    <TableCell className="pr-5">
                      <div className="flex justify-end gap-1">
                        {canInvite &&
                          member.invitationStatus !== "NOT_INVITED" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Email a new link"
                              aria-label={
                                "Email a new link to " + member.fullName
                              }
                              onClick={() =>
                                start({ kind: "send", ids: [member.id] })
                              }
                            >
                              <Mail className="h-4 w-4" />
                            </Button>
                          )}
                        {canInvite &&
                          member.invitationStatus !== "NOT_INVITED" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Re-issue link"
                              aria-label={
                                "Re-issue link for " + member.fullName
                              }
                              onClick={() =>
                                start({ kind: "issue", ids: [member.id] })
                              }
                            >
                              <RotateCw className="h-4 w-4" />
                            </Button>
                          )}
                        {canInvite && member.invitationStatus === "INVITED" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Revoke link"
                            aria-label={"Revoke link of " + member.fullName}
                            onClick={() => start({ kind: "revoke", member })}
                          >
                            <Ban className="h-4 w-4" />
                          </Button>
                        )}
                        {canRemove && member.invitationStatus !== "INVITED" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Remove candidate"
                            aria-label={"Remove " + member.fullName}
                            onClick={() => start({ kind: "remove", member })}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ConfirmActionDialog
        open={confirm !== null}
        title={confirm?.title ?? ""}
        description={confirm?.description ?? ""}
        confirmLabel={confirm?.confirmLabel ?? ""}
        pendingLabel={confirm?.pendingLabel ?? ""}
        destructive={confirm?.destructive}
        pending={confirm?.pending ?? false}
        error={confirm?.error ?? null}
        onConfirm={() => confirm?.run()}
        onCancel={() => setAction(null)}
      />
      <InvitationLinksDialog
        groupName={group.name}
        invitations={links}
        onClose={() => setLinks(null)}
      />
    </>
  );
}
