import { attemptGradingApi } from "@/features/testmanagement/api/attemptGrading.api";
import { inviteLinkApi } from "@/features/testmanagement/api/inviteLink.api";
import type {
  CandidateMemberDTO,
  ScoreStatus,
} from "@/features/testmanagement/types/candidateGroup";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import { releaseAllMessage } from "@/features/testmanagement/utils/attemptGrading.utils";
import {
  ATTEMPT_LABEL,
  attemptState,
  type AttemptState,
  formatDateTime,
  GRADE_POLL_MS,
  scoreView,
} from "@/features/testmanagement/utils/candidateGroup.utils";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { ScoreText } from "@/features/testmanagement/components/ScoreText";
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
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RotateCw, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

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

function AttemptCell({ member }: { member: CandidateMemberDTO }) {
  const state = attemptState(member);
  if (state === "NOT_STARTED") {
    return (
      <span className="text-muted-foreground">{ATTEMPT_LABEL[state]}</span>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <Badge variant={ATTEMPT_VARIANT[state]}>{ATTEMPT_LABEL[state]}</Badge>
      {member.attemptsUsed > 1 && (
        <span className="text-xs text-muted-foreground">
          {member.attemptsUsed} attempts
        </span>
      )}
    </div>
  );
}

function ReviewCell({
  member,
  assessmentId,
  linkId,
}: {
  member: CandidateMemberDTO;
  assessmentId: string;
  linkId: string;
}) {
  if (!member.finishedAttemptId) {
    return <span className="text-muted-foreground">—</span>;
  }
  return (
    <Button variant="outline" size="sm" asChild>
      <Link
        to={
          "/assessments/" +
          assessmentId +
          "/links/" +
          linkId +
          "/attempts/" +
          member.finishedAttemptId
        }
      >
        Review
      </Link>
    </Button>
  );
}

function GradingCell({ member }: { member: CandidateMemberDTO }) {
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

export function InviteLinkParticipantsCard({
  assessmentId,
  linkId,
}: {
  assessmentId: string;
  linkId: string;
}) {
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const participantsQuery = useQuery({
    queryKey: ["invite-links", assessmentId, linkId, "participants"],
    queryFn: () => inviteLinkApi.participants(assessmentId, linkId),
    refetchInterval: (query) =>
      query.state.data?.some((member) => member.scoreStatus === "NOT_GRADED")
        ? GRADE_POLL_MS
        : false,
  });
  const people = participantsQuery.data ?? [];

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["invite-links", assessmentId] });

  const releaseAll = useMutation({
    mutationFn: () => attemptGradingApi.releaseAll(assessmentId),
    onSuccess: async (result) => {
      await refresh();
      toast.success(releaseAllMessage(result));
    },
    onError: (error) =>
      toast.error(getAssessmentErrorMessage(error, "Could not release the results.")),
  });
  const canRelease = hasPermission("ASSESSMENT_UPDATE") && people.some((member) => member.scoreStatus === "DRAFT" || member.scoreStatus === "REVIEWED");

  return (
    <Card>
      <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <CardTitle>Participants</CardTitle>
          <CardDescription>
            {participantsQuery.data
              ? people.length +
                (people.length === 1 ? " person has" : " people have") +
                " joined through this link."
              : "People who open this link, with their attempt and result."}
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          {canRelease && (
            <Button
              size="sm"
              disabled={releaseAll.isPending}
              onClick={() => releaseAll.mutate()}
            >
              Release all reviewed
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            disabled={participantsQuery.isFetching}
            onClick={() => void refresh()}
          >
            <RotateCw
              className={cn(
                "h-4 w-4",
                participantsQuery.isFetching && "animate-spin",
              )}
            />
            Refresh
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {participantsQuery.isLoading ? (
          <p className="p-6 text-sm text-muted-foreground">
            Loading participants...
          </p>
        ) : participantsQuery.isError ? (
          <div className="space-y-3 p-6">
            <p className="text-sm text-destructive">
              {getAssessmentErrorMessage(
                participantsQuery.error,
                "Could not load the participants.",
              )}
            </p>
            <Button
              variant="outline"
              onClick={() => participantsQuery.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : people.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Users className="size-5" />
            </span>
            <p className="font-medium">
              Nobody has joined through this link yet.
            </p>
            <p className="text-sm text-muted-foreground">
              People appear here as soon as they enter their name and email.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead className="min-w-40 pl-6">Name</TableHead>
                <TableHead className="min-w-52">Email</TableHead>
                <TableHead>Last joined</TableHead>
                <TableHead>Attempt</TableHead>
                <TableHead>Score</TableHead>
                <TableHead>Grading</TableHead>
                <TableHead className="pr-6">Answers</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {people.map((member) => (
                <TableRow key={member.id}>
                  <TableCell className="whitespace-normal py-3 pl-6 font-medium">
                    {member.fullName}
                  </TableCell>
                  <TableCell className="whitespace-normal break-all text-sm">
                    {member.email}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm">
                    {formatDateTime(member.invitedAt)}
                  </TableCell>
                  <TableCell>
                    <AttemptCell member={member} />
                  </TableCell>
                  <TableCell>
                    <ScoreText member={member} />
                  </TableCell>
                  <TableCell>
                    <GradingCell member={member} />
                  </TableCell>
                  <TableCell className="pr-6">
                    <ReviewCell
                      member={member}
                      assessmentId={assessmentId}
                      linkId={linkId}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
