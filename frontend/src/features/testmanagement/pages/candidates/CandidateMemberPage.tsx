import { candidateMemberApi } from "@/features/testmanagement/api/candidateMember.api";
import { EditNameDialog } from "@/features/testmanagement/components/EditNameDialog";
import { EntryCodeDialog } from "@/features/testmanagement/components/EntryCodeDialog";
import { MemberActionDialog } from "@/features/testmanagement/components/MemberActionDialog";
import { MemberAttemptsTable } from "@/features/testmanagement/components/MemberAttemptsTable";
import { ScoreText } from "@/features/testmanagement/components/ScoreText";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import { formatDateTime } from "@/features/testmanagement/utils/candidateGroup.utils";
import {
  eventText,
  NOTE_MAX,
  otherNames,
  timesText,
} from "@/features/testmanagement/utils/candidateMember.utils";
import { candidatePaths } from "@/features/testmanagement/utils/candidatePaths";
import type { EntryCodeDTO } from "@/features/testmanagement/types/candidateMember";
import { limitsText } from "@/features/testmanagement/utils/scoreBand.utils";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Textarea } from "@/shared/components/ui/textarea";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Ban,
  Clock,
  KeyRound,
  Pencil,
  Plus,
  RotateCcw,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

const POLL_MS = 30000;

type MemberAction = "attempts" | "time" | "revoke" | "reinstate";

const ACTION_DONE: Record<MemberAction, string> = {
  attempts: "Attempts added",
  time: "Time added",
  revoke: "Access revoked",
  reinstate: "Access restored",
};

const ACTION_DIALOG: Record<
  MemberAction,
  Omit<
    Parameters<typeof MemberActionDialog>[0],
    "pending" | "error" | "onSubmit" | "onClose"
  >
> = {
  attempts: {
    title: "Add attempts",
    description:
      "Lets this candidate start more attempts than the assessment normally allows. It does not change anyone else.",
    confirmLabel: "Add attempts",
    pendingLabel: "Adding...",
    amount: { label: "Extra attempts (1 to 10)", min: 1, max: 10, initial: 1 },
  },
  time: {
    title: "Add time",
    description:
      "Moves the end of the attempt in progress later. It can never go past the time the link closes.",
    confirmLabel: "Add time",
    pendingLabel: "Adding...",
    amount: { label: "Minutes (1 to 180)", min: 1, max: 180, initial: 10 },
  },
  revoke: {
    title: "Revoke access",
    description:
      "The candidate is signed out of the exam at once and cannot open the link again. Their answers and results are kept. You can restore access later.",
    confirmLabel: "Revoke access",
    pendingLabel: "Revoking...",
    destructive: true,
  },
  reinstate: {
    title: "Restore access",
    description:
      "The candidate can open the link again and carry on where they stopped. They must open the link themselves to sign in again.",
    confirmLabel: "Restore access",
    pendingLabel: "Restoring...",
  },
};

export default function CandidateMemberPage() {
  const {
    assessmentId = "",
    linkId = "",
    memberId = "",
  } = useParams<{ assessmentId: string; linkId: string; memberId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const [editing, setEditing] = useState(false);
  const [action, setAction] = useState<MemberAction | null>(null);
  const [codeOpen, setCodeOpen] = useState(false);
  const [issued, setIssued] = useState<EntryCodeDTO | null>(null);
  const [noteText, setNoteText] = useState("");

  const key = ["candidate-member", assessmentId, linkId, memberId];
  const detailQuery = useQuery({
    queryKey: key,
    queryFn: () => candidateMemberApi.get(assessmentId, linkId, memberId),
    enabled: Boolean(assessmentId && linkId && memberId),
    refetchInterval: POLL_MS,
    retry: false,
  });
  const detail = detailQuery.data;
  const canEdit = hasPermission("ASSESSMENT_UPDATE");

  const afterChange = async (
    updated: NonNullable<typeof detail>,
    message: string,
  ) => {
    queryClient.setQueryData(key, updated);
    await queryClient.invalidateQueries({
      queryKey: ["candidate-hub", assessmentId],
    });
    toast.success(message);
  };

  const rename = useMutation({
    mutationFn: (name: string) =>
      candidateMemberApi.updateName(assessmentId, linkId, memberId, name),
    onSuccess: async (updated) => {
      setEditing(false);
      await afterChange(updated, "Name saved");
    },
  });
  const addNote = useMutation({
    mutationFn: (text: string) =>
      candidateMemberApi.addNote(assessmentId, linkId, memberId, text),
    onSuccess: async (updated) => {
      setNoteText("");
      await afterChange(updated, "Note added");
    },
  });

  const act = useMutation({
    mutationFn: (input: {
      kind: MemberAction;
      amount: number;
      reason: string;
    }) => {
      switch (input.kind) {
        case "attempts":
          return candidateMemberApi.grantAttempts(
            assessmentId,
            linkId,
            memberId,
            input.amount,
            input.reason,
          );
        case "time":
          return candidateMemberApi.addTime(
            assessmentId,
            linkId,
            memberId,
            input.amount,
            input.reason,
          );
        case "revoke":
          return candidateMemberApi.revoke(
            assessmentId,
            linkId,
            memberId,
            input.reason,
          );
        case "reinstate":
          return candidateMemberApi.reinstate(
            assessmentId,
            linkId,
            memberId,
            input.reason,
          );
      }
    },
    onSuccess: async (updated, input) => {
      setAction(null);
      await afterChange(updated, ACTION_DONE[input.kind]);
    },
  });
  const issueCode = useMutation({
    mutationFn: () =>
      candidateMemberApi.issueEntryCode(assessmentId, linkId, memberId),
    onSuccess: async (result) => {
      setIssued(result);
      await queryClient.invalidateQueries({ queryKey: key });
    },
  });
  const revoked = detail?.member.invitationStatus === "REVOKED";

  const others = detail ? otherNames(detail.names) : [];
  const limits = detail
    ? limitsText(detail.passScorePercent, detail.highScorePercent)
    : null;

  return (
    <MainLayout
      pathName={{
        candidates: "Candidates",
        ...(detail
          ? {
              [assessmentId]: detail.assessmentTitle,
              [linkId]: detail.linkName,
              [memberId]: detail.member.fullName,
            }
          : {}),
      }}
    >
      <div className="space-y-5 pb-6">
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate(candidatePaths.link(assessmentId, linkId))}
        >
          <ArrowLeft className="h-4 w-4" />{" "}
          Back
        </Button>

        {detailQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-8 w-72" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : detailQuery.isError || !detail ? (
          <Card>
            <CardContent className="space-y-3 pt-6">
              <p className="text-sm text-destructive">
                {getAssessmentErrorMessage(
                  detailQuery.error,
                  "This candidate could not be found.",
                )}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => detailQuery.refetch()}>
                  Try again
                </Button>
                <Button
                  variant="ghost"
                  onClick={() =>
                    navigate(candidatePaths.link(assessmentId, linkId))
                  }
                >
                  Back
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-2xl font-semibold tracking-tight">
                    {detail.member.fullName}
                  </h1>
                  {canEdit && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditing(true)}
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit name
                    </Button>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  {detail.member.email} · {detail.linkName}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {revoked && <Badge variant="destructive">Access revoked</Badge>}
                {detail.member.scoreStatus ? (
                  <ScoreText member={detail.member} />
                ) : (
                  <Badge variant="outline">No result yet</Badge>
                )}
              </div>
            </div>

            {canEdit && (
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setAction("attempts")}
                >
                  <Plus className="h-3.5 w-3.5" /> Add attempts
                </Button>
                {detail.openAttemptDeadline && !revoked && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setAction("time")}
                  >
                    <Clock className="h-3.5 w-3.5" /> Add time
                  </Button>
                )}
                {detail.entryVerification === "CODE" && !revoked && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCodeOpen(true)}
                  >
                    <KeyRound className="h-3.5 w-3.5" /> Issue entry code
                  </Button>
                )}
                {revoked ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setAction("reinstate")}
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Restore access
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setAction("revoke")}
                  >
                    <Ban className="h-3.5 w-3.5" /> Revoke access
                  </Button>
                )}
              </div>
            )}

            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-xs font-medium text-muted-foreground">
                  First joined
                </dt>
                <dd className="mt-1 text-sm font-medium">
                  {formatDateTime(detail.firstJoinedAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">
                  Last joined
                </dt>
                <dd className="mt-1 text-sm font-medium">
                  {formatDateTime(detail.member.invitedAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">
                  Opened the link
                </dt>
                <dd className="mt-1 text-sm font-medium">
                  {timesText(detail.timesJoined)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">
                  Score limits
                </dt>
                <dd className="mt-1 text-sm font-medium">{limits ?? "None"}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">
                  Extra attempts given
                </dt>
                <dd className="mt-1 text-sm font-medium">
                  {detail.extraAttempts}
                </dd>
              </div>
              {detail.openAttemptDeadline && (
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">
                    Current attempt ends
                  </dt>
                  <dd className="mt-1 text-sm font-medium">
                    {formatDateTime(detail.openAttemptDeadline)}
                  </dd>
                </div>
              )}
            </dl>

            {(others.length > 0 || detail.nameLocked) && (
              <Card>
                <CardContent className="space-y-3 pt-6">
                  {others.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-sm font-medium">
                        The candidate also typed another name
                      </p>
                      <ul className="space-y-1.5">
                        {others.map((entry) => (
                          <li
                            key={entry.name}
                            className="flex flex-wrap items-center gap-3 text-sm"
                          >
                            <span>
                              {entry.name}{" "}
                              <span className="text-muted-foreground">
                                ({timesText(entry.times)}, last{" "}
                                {formatDateTime(entry.lastEnteredAt)})
                              </span>
                            </span>
                            {canEdit && (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={rename.isPending}
                                onClick={() => rename.mutate(entry.name)}
                              >
                                Use this name
                              </Button>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {detail.nameLocked && (
                    <p className="text-sm text-muted-foreground">
                      The name is locked because this candidate has started an
                      attempt. Only someone who can edit this assessment can
                      change it.
                    </p>
                  )}
                </CardContent>
              </Card>
            )}

            {(detail.possibleDuplicates ?? []).length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Possible duplicates
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    Other candidates in this assessment entered the same name.
                    If it is the same person, revoke the extra one.
                  </p>
                  <ul className="space-y-1.5 text-sm">
                    {(detail.possibleDuplicates ?? []).map((other) => (
                      <li key={other.memberId}>
                        <Link
                          to={candidatePaths.member(
                            assessmentId,
                            other.linkId,
                            other.memberId,
                          )}
                          className="font-medium hover:text-primary hover:underline"
                        >
                          {other.fullName}
                        </Link>
                        <span className="text-muted-foreground">
                          {" "}
                          · {other.email} · {other.linkName}
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            <Card className="gap-0 overflow-hidden p-0 py-0">
              <CardHeader className="px-6 pt-4 pb-3">
                <CardTitle className="text-base">Attempts</CardTitle>
              </CardHeader>
              <MemberAttemptsTable
                attempts={detail.attempts}
                assessmentId={assessmentId}
                linkId={linkId}
              />
            </Card>

            <div className="grid gap-5 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Notes</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {canEdit && (
                    <div className="space-y-2">
                      <label htmlFor="member-note" className="sr-only">
                        New note
                      </label>
                      <Textarea
                        id="member-note"
                        value={noteText}
                        maxLength={NOTE_MAX}
                        rows={3}
                        onChange={(event) => setNoteText(event.target.value)}
                      />
                      {addNote.isError && (
                        <p role="alert" className="text-sm text-destructive">
                          {getAssessmentErrorMessage(
                            addNote.error,
                            "Could not add the note.",
                          )}
                        </p>
                      )}
                      <Button
                        size="sm"
                        disabled={addNote.isPending || !noteText.trim()}
                        onClick={() => addNote.mutate(noteText.trim())}
                      >
                        {addNote.isPending ? "Adding..." : "Add note"}
                      </Button>
                      <p className="text-xs text-muted-foreground">
                        Notes are for teachers only. The candidate never sees
                        them, and they cannot be changed after saving.
                      </p>
                    </div>
                  )}
                  {detail.notes.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No notes yet.
                    </p>
                  ) : (
                    <ul className="space-y-3">
                      {detail.notes.map((note) => (
                        <li key={note.id} className="text-sm">
                          <p className="whitespace-pre-wrap">{note.text}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {note.authorName || "Unknown"} ·{" "}
                            {formatDateTime(note.writtenAt)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Activity</CardTitle>
                </CardHeader>
                <CardContent>
                  {detail.activity.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Nothing has changed on this candidate yet.
                    </p>
                  ) : (
                    <ul className="space-y-3">
                      {detail.activity.map((event, index) => (
                        <li key={event.occurredAt + index} className="text-sm">
                          <p>{eventText(event)}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {event.actorName || "System"} ·{" "}
                            {formatDateTime(event.occurredAt)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>

      {codeOpen && detail && (
        <EntryCodeDialog
          name={detail.member.fullName}
          issued={issued}
          pending={issueCode.isPending}
          error={
            issueCode.isError
              ? getAssessmentErrorMessage(
                  issueCode.error,
                  "Could not issue a code.",
                )
              : null
          }
          onIssue={() => issueCode.mutate()}
          onClose={() => {
            issueCode.reset();
            setIssued(null);
            setCodeOpen(false);
          }}
        />
      )}

      {action && detail && (
        <MemberActionDialog
          {...ACTION_DIALOG[action]}
          pending={act.isPending}
          error={
            act.isError
              ? getAssessmentErrorMessage(
                  act.error,
                  "Could not save the change.",
                )
              : null
          }
          onSubmit={(amount, reason) =>
            act.mutate({ kind: action, amount, reason })
          }
          onClose={() => {
            act.reset();
            setAction(null);
          }}
        />
      )}

      {editing && detail && (
        <EditNameDialog
          currentName={detail.member.fullName}
          pending={rename.isPending}
          error={
            rename.isError
              ? getAssessmentErrorMessage(
                  rename.error,
                  "Could not save the name.",
                )
              : null
          }
          onSave={(name) => rename.mutate(name)}
          onClose={() => {
            rename.reset();
            setEditing(false);
          }}
        />
      )}
    </MainLayout>
  );
}
