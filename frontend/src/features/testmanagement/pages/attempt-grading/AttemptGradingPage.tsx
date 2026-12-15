import { attemptGradingApi } from "@/features/testmanagement/api/attemptGrading.api";
import { inviteLinkApi } from "@/features/testmanagement/api/inviteLink.api";
import {
  AttemptGradingPanel,
  type ReleaseResult,
  type SaveGrade,
} from "@/features/testmanagement/components/AttemptGradingPanel";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import { GRADE_POLL_MS } from "@/features/testmanagement/utils/candidateGroup.utils";
import { candidatePaths } from "@/features/testmanagement/utils/candidatePaths";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

export default function AttemptGradingPage() {
  const { assessmentId, linkId, attemptId } = useParams<{
    assessmentId: string;
    linkId: string;
    attemptId: string;
  }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();

  const gradingKey = ["attempt-grading", assessmentId, attemptId];
  const gradingQuery = useQuery({
    queryKey: gradingKey,
    queryFn: () =>
      attemptGradingApi.get(assessmentId as string, attemptId as string),
    enabled: Boolean(assessmentId && attemptId),
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.scoreStatus === "NOT_GRADED" ? GRADE_POLL_MS : false,
  });
  const linkQuery = useQuery({
    queryKey: ["invite-links", assessmentId, linkId],
    queryFn: () => inviteLinkApi.get(assessmentId as string, linkId as string),
    enabled: Boolean(assessmentId && linkId),
    retry: false,
  });
  const grading = gradingQuery.data;
  const link = linkQuery.data;

  const saveGrade = useMutation({
    mutationFn: (variables: Parameters<SaveGrade>) =>
      attemptGradingApi.saveGrade(
        assessmentId as string,
        attemptId as string,
        variables[0].assessmentQuestionId,
        variables[1],
      ),
    onSuccess: async (updated) => {
      queryClient.setQueryData(gradingKey, updated);
      await queryClient.invalidateQueries({
        queryKey: ["invite-links", assessmentId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["candidate-hub", assessmentId],
      });
      toast.success("Grade saved");
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: gradingKey });
    },
  });

  const release = useMutation({
    mutationFn: () =>
      attemptGradingApi.release(assessmentId as string, attemptId as string),
    onSuccess: async (updated) => {
      queryClient.setQueryData(gradingKey, updated);
      await queryClient.invalidateQueries({
        queryKey: ["invite-links", assessmentId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["candidate-hub", assessmentId],
      });
      toast.success("Result released");
    },
  });

  const onRelease: ReleaseResult = async () => {
    try {
      await release.mutateAsync();
    } catch (error) {
      toast.error(getAssessmentErrorMessage(error, "Could not release the result."));
    }
  };

  const onSaveGrade: SaveGrade = async (item, input) => {
    try {
      await saveGrade.mutateAsync([item, input]);
    } catch (error) {
      const message = getAssessmentErrorMessage(
        error,
        "Could not save the grade.",
      );
      toast.error(message);
      throw new Error(message);
    }
  };

  const back = () =>
    navigate(candidatePaths.link(assessmentId as string, linkId as string));

  return (
    <MainLayout
      pathName={{
        candidates: "Candidates",
        attempts: "Attempt review",
        ...(link
          ? { [link.assessmentId]: link.assessmentTitle, [link.id]: link.name }
          : {}),
        ...(grading && attemptId ? { [attemptId]: grading.candidateName } : {}),
      }}
    >
      <div className="space-y-5 pb-6">
        <Button variant="outline" size="sm" onClick={back}>
          <ArrowLeft className="h-4 w-4" /> Back to candidates
        </Button>

        {gradingQuery.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading answers...</p>
        ) : gradingQuery.isError || !grading ? (
          <Card>
            <CardContent className="space-y-3 pt-6">
              <p className="text-sm text-destructive">
                {getAssessmentErrorMessage(
                  gradingQuery.error,
                  "This attempt could not be opened.",
                )}
              </p>
              <Button variant="outline" onClick={() => gradingQuery.refetch()}>
                Try again
              </Button>
            </CardContent>
          </Card>
        ) : (
          <AttemptGradingPanel
            key={grading.attemptId}
            grading={grading}
            canGrade={hasPermission("ASSESSMENT_UPDATE")}
            onSaveGrade={onSaveGrade}
            onRelease={onRelease}
          />
        )}
      </div>
    </MainLayout>
  );
}
