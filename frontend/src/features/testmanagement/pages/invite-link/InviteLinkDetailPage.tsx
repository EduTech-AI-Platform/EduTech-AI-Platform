import { SessionReviewActions } from "../../components/peer-review/SessionReviewActions";
import { inviteLinkApi } from "@/features/testmanagement/api/inviteLink.api";
import { ConfirmActionDialog } from "@/features/testmanagement/components/ConfirmActionDialog";
import { InviteLinkParticipantsCard } from "@/features/testmanagement/components/InviteLinkParticipantsCard";
import { LinkStateLabel } from "@/features/testmanagement/components/InviteLinksCard";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import { copyText } from "@/features/testmanagement/utils/invitation.utils";
import { formatLinkWindow } from "@/features/testmanagement/utils/inviteLink.utils";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/shared/components/ui/card";
import { limitsText } from "@/features/testmanagement/utils/scoreBand.utils";
import { Input } from "@/shared/components/ui/input";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Ban, Copy, Lock } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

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

export default function InviteLinkDetailPage() {
  const { id: assessmentId, linkId } = useParams<{
    id: string;
    linkId: string;
  }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const [revoking, setRevoking] = useState(false);

  const linkQuery = useQuery({
    queryKey: ["invite-links", assessmentId, linkId],
    queryFn: () => inviteLinkApi.get(assessmentId as string, linkId as string),
    enabled: Boolean(assessmentId && linkId),
    retry: false,
  });
  const link = linkQuery.data;

  const revoke = useMutation({
    mutationFn: () =>
      inviteLinkApi.revoke(assessmentId as string, linkId as string),
    onSuccess: async (revoked) => {
      queryClient.setQueryData(["invite-links", assessmentId, linkId], revoked);
      await queryClient.invalidateQueries({
        queryKey: ["invite-links", assessmentId],
      });
      setRevoking(false);
      toast.success("Link revoked");
    },
  });

  const copy = async (text: string, message: string) => {
    if (await copyText(text)) {
      toast.success(message);
    } else {
      toast.error("Could not copy. Select the text and copy it by hand.");
    }
  };

  const back = () => navigate("/assessments/" + assessmentId + "?tab=links");

  return (
    <MainLayout
      pathName={{
        assessments: "Assessments",
        links: "Invite links",
        ...(link
          ? { [link.assessmentId]: link.assessmentTitle, [link.id]: link.name }
          : {}),
      }}
    >
      <div className="space-y-5 pb-6">
        <Button variant="outline" size="sm" onClick={back}>
          <ArrowLeft className="h-4 w-4" /> Back to assessment
        </Button>

        {linkQuery.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading link...</p>
        ) : linkQuery.isError || !link ? (
          <Card>
            <CardContent className="space-y-3 pt-6">
              <p className="text-sm text-destructive">
                {getAssessmentErrorMessage(
                  linkQuery.error,
                  "This link could not be found.",
                )}
              </p>
              <Button variant="outline" onClick={() => linkQuery.refetch()}>
                Try again
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader className="gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-2xl leading-none font-semibold tracking-tight">
                      {link.name}
                    </h1>
                    <LinkStateLabel link={link} />
                  </div>
                  <CardDescription>Invite link details</CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <SessionReviewActions assessmentId={link.assessmentId} groupId={link.id} name={link.name} phase={link.phase} active={link.status === "ACTIVE"} />
                  <Button
                    variant="outline"
                    onClick={() => copy(link.link, "Link copied")}
                  >
                    <Copy className="h-4 w-4" /> Copy link
                  </Button>
                  {hasPermission("ASSESSMENT_UPDATE") &&
                    link.status === "ACTIVE" && (
                      <Button
                        variant="outline"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setRevoking(true)}
                      >
                        <Ban className="h-4 w-4" /> Revoke link
                      </Button>
                    )}
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="invite-link-url"
                    className="text-sm font-medium"
                  >
                    Link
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
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="invite-link-code"
                    className="flex items-center gap-1.5 text-sm font-medium"
                  >
                    <Lock className="h-3.5 w-3.5" /> Access code
                  </label>
                  <div className="flex gap-2">
                    <Input
                      id="invite-link-code"
                      readOnly
                      disabled
                      value={link.accessCode}
                      className="font-mono"
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label="Copy access code"
                      onClick={() =>
                        copy(link.accessCode, "Access code copied")
                      }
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
                        navigate("/assessments/" + link.assessmentId)
                      }
                    >
                      {link.assessmentTitle}
                    </button>
                  </Field>
                  <Field label="Time limit">
                    {formatLinkWindow(link.startsAt, link.endsAt)}
                  </Field>
                  <Field label="Participants">
                    {link.participantCount} / {link.maxParticipants}
                  </Field>
                  <Field label="Created by">{link.ownerName || "—"}</Field>
                  <Field label="Score limits">
                    {limitsText(link.passScorePercent, link.highScorePercent) ??
                      "None"}
                  </Field>
                </dl>
              </CardContent>
            </Card>

            <InviteLinkParticipantsCard
              assessmentId={link.assessmentId}
              linkId={link.id}
            />
          </>
        )}
      </div>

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
