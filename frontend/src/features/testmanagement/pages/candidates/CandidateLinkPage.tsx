import { SessionReviewActions } from "../../components/peer-review/SessionReviewActions";
import { candidateHubApi } from "@/features/testmanagement/api/candidateHub.api";
import { inviteLinkApi } from "@/features/testmanagement/api/inviteLink.api";
import { CandidatePeoplePanel } from "@/features/testmanagement/components/CandidatePeoplePanel";
import { ConfirmActionDialog } from "@/features/testmanagement/components/ConfirmActionDialog";
import { CreateInviteLinkDialog } from "@/features/testmanagement/components/CreateInviteLinkDialog";
import { LinkStateLabel } from "@/features/testmanagement/components/LinkStateLabel";
import { SendInvitationsDialog } from "@/features/testmanagement/components/SendInvitationsDialog";
import { useCandidatePeople } from "@/features/testmanagement/hooks/useCandidatePeople";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import { candidatePaths } from "@/features/testmanagement/utils/candidatePaths";
import { percentText } from "@/features/testmanagement/utils/candidateHub.utils";
import { copyText } from "@/features/testmanagement/utils/invitation.utils";
import {
  duplicateForm,
  formFromLink,
  formatLinkWindow,
} from "@/features/testmanagement/utils/inviteLink.utils";
import { limitsText } from "@/features/testmanagement/utils/scoreBand.utils";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Ban,
  Copy,
  CopyPlus,
  Ellipsis,
  Mail,
  Pencil,
  RefreshCw,
} from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

const POLL_MS = 30000;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="gap-1 p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
    </Card>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm font-medium">{children}</dd>
    </div>
  );
}

export default function CandidateLinkPage() {
  const { assessmentId = "", linkId = "" } = useParams<{
    assessmentId: string;
    linkId: string;
  }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const [revoking, setRevoking] = useState(false);
  const [editing, setEditing] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [sending, setSending] = useState(false);

  const linkQuery = useQuery({
    queryKey: ["invite-links", assessmentId, linkId],
    queryFn: () => inviteLinkApi.get(assessmentId, linkId),
    enabled: Boolean(assessmentId && linkId),
    retry: false,
  });
  const link = linkQuery.data;

  const overviewQuery = useQuery({
    queryKey: ["candidate-hub", assessmentId, "links"],
    queryFn: () => candidateHubApi.links(assessmentId),
    enabled: linkQuery.isSuccess,
    refetchInterval: POLL_MS,
  });
  const overview = overviewQuery.data?.find((row) => row.link.id === linkId);

  const { query, peopleQuery, changeQuery } = useCandidatePeople(assessmentId, {
    enabled: linkQuery.isSuccess,
    lockedLinkId: linkId,
  });

  const revoke = useMutation({
    mutationFn: () => inviteLinkApi.revoke(assessmentId, linkId),
    onSuccess: async (revoked) => {
      queryClient.setQueryData(["invite-links", assessmentId, linkId], revoked);
      await queryClient.invalidateQueries({
        queryKey: ["candidate-hub", assessmentId],
      });
      setRevoking(false);
      toast.success("Link revoked");
    },
  });

  const syncRoster = useMutation({
    mutationFn: () => inviteLinkApi.syncRoster(assessmentId, linkId),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({
        queryKey: ["candidate-hub", assessmentId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["invite-links", assessmentId, linkId],
      });
      toast.success(
        "Class list refreshed: " +
          result.added +
          " added, " +
          result.removed +
          " withdrawn.",
      );
    },
    onError: (failure) => {
      toast.error(
        getAssessmentErrorMessage(failure, "Could not refresh the class list."),
      );
    },
  });

  const copy = async (text: string, message: string) => {
    if (await copyText(text)) {
      toast.success(message);
    } else {
      toast.error("Could not copy. Select the text and copy it by hand.");
    }
  };

  const limits = link
    ? limitsText(link.passScorePercent, link.highScorePercent)
    : null;
  const gradesKnown = Boolean(overview?.gradesAvailable);

  return (
    <MainLayout
      pathName={{
        candidates: "Candidates",
        attempts: "Attempt review",
        ...(link
          ? { [link.assessmentId]: link.assessmentTitle, [link.id]: link.name }
          : {}),
      }}
    >
      <div className="space-y-5 pb-6">
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate(candidatePaths.hub(assessmentId))}
        >
          <ArrowLeft className="h-4 w-4" /> All links
        </Button>

        {linkQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-8 w-72" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : linkQuery.isError || !link ? (
          <Card>
            <CardContent className="space-y-3 pt-6">
              <p className="text-sm text-destructive">
                {getAssessmentErrorMessage(
                  linkQuery.error,
                  "This link could not be found.",
                )}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => linkQuery.refetch()}>
                  Try again
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => navigate(candidatePaths.hub(assessmentId))}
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
                    {link.name}
                  </h1>
                  <LinkStateLabel link={link} />
                </div>
                <p className="text-sm text-muted-foreground">
                  {formatLinkWindow(link.startsAt, link.endsAt)}
                  {limits ? " · " + limits : ""}
                </p>
              </div>
              <div className="ml-auto flex max-w-full flex-wrap items-start justify-end gap-2">
                <SessionReviewActions assessmentId={assessmentId} groupId={linkId} name={link.name} phase={link.phase} active={link.status === "ACTIVE"} />
                <Button
                  variant="outline"
                  onClick={() => copy(link.link, "Link copied")}
                >
                  <Copy className="h-4 w-4" /> Copy link
                </Button>
                {hasPermission("ASSESSMENT_UPDATE") &&
                  link.audience === "INTERNAL" &&
                  link.status === "ACTIVE" && (
                    <Button
                      variant="outline"
                      disabled={syncRoster.isPending}
                      onClick={() => syncRoster.mutate()}
                    >
                      <RefreshCw className="h-4 w-4" />
                      {syncRoster.isPending
                        ? "Refreshing..."
                        : "Refresh class list"}
                    </Button>
                  )}
                {hasPermission("ASSESSMENT_UPDATE") &&
                  link.audience === "INTERNAL" &&
                  link.status === "ACTIVE" && (
                    <Button variant="outline" onClick={() => setSending(true)}>
                      <Mail className="h-4 w-4" /> Send invitations
                    </Button>
                  )}
                {hasPermission("ASSESSMENT_UPDATE") && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="icon" aria-label="Link actions" title="Link actions">
                        <Ellipsis className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setDuplicating(true)}>
                        <CopyPlus className="h-4 w-4" /> Duplicate
                      </DropdownMenuItem>
                      {link.status === "ACTIVE" && (
                        <>
                          <DropdownMenuItem onSelect={() => setEditing(true)}>
                            <Pencil className="h-4 w-4" /> Edit
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem variant="destructive" onSelect={() => setRevoking(true)}>
                            <Ban className="h-4 w-4" /> Revoke link
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              <Stat
                label={link.audience === "INTERNAL" ? "On the list" : "Joined"}
                value={
                  link.audience === "INTERNAL"
                    ? String(link.participantCount)
                    : link.participantCount + " / " + link.maxParticipants
                }
              />
              <Stat
                label="Submitted"
                value={String(overview?.submitted ?? 0)}
              />
              <Stat
                label="In progress"
                value={String(overview?.inProgress ?? 0)}
              />
              <Stat
                label="To grade"
                value={
                  gradesKnown && overview?.toGrade != null
                    ? String(overview.toGrade)
                    : "—"
                }
              />
              <Stat
                label="Average score"
                value={
                  gradesKnown ? percentText(overview?.averagePercent) : "—"
                }
              />
            </div>

            <Card>
              <CardContent className="space-y-5 pt-6">
                <div className="space-y-1.5">
                  <label
                    htmlFor="invite-link-url"
                    className="text-sm font-medium"
                  >
                    Link to share
                  </label>
                  <div className="flex gap-2">
                    <Input
                      id="invite-link-url"
                      readOnly
                      value={link.link}
                      onFocus={(event) => event.target.select()}
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label="Copy link address"
                      onClick={() => copy(link.link, "Link copied")}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    The access code is part of the link and cannot be changed.
                    To stop using it, revoke the link and create a new one.
                  </p>
                </div>

                <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label="Assessment">
                    <button
                      type="button"
                      className="text-left hover:text-primary hover:underline"
                      onClick={() =>
                        navigate(candidatePaths.hub(link.assessmentId))
                      }
                    >
                      {link.assessmentTitle}
                    </button>
                  </Field>
                  <Field label="Score limits">{limits ?? "None"}</Field>
                  <Field label="Created by">{link.ownerName || "—"}</Field>
                  <Field label="Entry check">
                    {link.entryVerification === "CODE"
                      ? "Code required (set in the exam policy)"
                      : "Open (set in the exam policy)"}
                  </Field>
                  <Field label="Who can join">
                    {link.audience === "INTERNAL"
                      ? "Students of " + (link.trainingClassName ?? "a class")
                      : "Anyone with the link"}
                  </Field>
                </dl>
              </CardContent>
            </Card>

            <Card className="gap-0 overflow-hidden p-0 py-0">
              <div className="px-6 pt-4">
                <h2 className="text-base font-semibold">Candidates</h2>
              </div>
              <div className="pt-3">
                <CandidatePeoplePanel
                  assessmentId={assessmentId}
                  links={[]}
                  lockedLink
                  query={query}
                  data={peopleQuery.data}
                  loading={peopleQuery.isLoading}
                  error={
                    peopleQuery.isError
                      ? getAssessmentErrorMessage(
                          peopleQuery.error,
                          "Could not load the candidates.",
                        )
                      : null
                  }
                  onQuery={changeQuery}
                  onRetry={() => peopleQuery.refetch()}
                />
              </div>
            </Card>
          </>
        )}
      </div>

      {editing && link && (
        <CreateInviteLinkDialog
          assessmentId={assessmentId}
          open
          editing={link}
          initial={formFromLink(link)}
          onOpenChange={(next) => !next && setEditing(false)}
          onCreated={async (saved) => {
            queryClient.setQueryData(
              ["invite-links", assessmentId, linkId],
              saved,
            );
            await queryClient.invalidateQueries({
              queryKey: ["candidate-hub", assessmentId],
            });
            setEditing(false);
            toast.success("Link saved");
          }}
        />
      )}

      {duplicating && link && (
        <CreateInviteLinkDialog
          assessmentId={assessmentId}
          open
          initial={duplicateForm(link)}
          onOpenChange={(next) => !next && setDuplicating(false)}
          onCreated={async (created) => {
            await queryClient.invalidateQueries({
              queryKey: ["candidate-hub", assessmentId],
            });
            setDuplicating(false);
            toast.success("Link created");
            navigate(candidatePaths.link(assessmentId, created.id));
          }}
        />
      )}

      {sending && link && (
        <SendInvitationsDialog
          assessmentId={assessmentId}
          linkId={linkId}
          open
          onOpenChange={(next) => !next && setSending(false)}
        />
      )}

      <ConfirmActionDialog
        open={revoking}
        title="Revoke this link?"
        description="Nobody will be able to open it any more, and candidates who are taking the exam through it will be signed out. This cannot be undone."
        confirmLabel="Revoke link"
        pendingLabel="Revoking..."
        destructive
        pending={revoke.isPending}
        error={
          revoke.isError
            ? getAssessmentErrorMessage(
                revoke.error,
                "Could not revoke the link.",
              )
            : null
        }
        onConfirm={() => revoke.mutate()}
        onCancel={() => {
          revoke.reset();
          setRevoking(false);
        }}
      />
    </MainLayout>
  );
}
