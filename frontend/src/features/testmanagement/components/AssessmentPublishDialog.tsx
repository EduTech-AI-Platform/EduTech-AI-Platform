import { assessmentApi } from "@/features/testmanagement/api/assessment.api";
import type { AssessmentDTO } from "@/features/testmanagement/types";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

export function AssessmentPublishDialog({
  assessment,
  onOpenChange,
}: {
  assessment: AssessmentDTO | null;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const latestQuery = useQuery({
    queryKey: ["assessments", "detail", assessment?.id],
    queryFn: () => assessmentApi.getById(assessment!.id),
    enabled: Boolean(assessment),
    refetchOnMount: "always",
  });
  const currentAssessment = latestQuery.data ?? assessment;
  const contentTypes = currentAssessment?.contentTypes?.length
    ? currentAssessment.contentTypes : [currentAssessment?.type];
  const unknownSelectionMode = currentAssessment?.questionSelectionMode !== "POLICY_CONFIGURED"
    && currentAssessment?.questionSelectionMode !== "LEGACY_FIXED";
  const needsReview = currentAssessment?.questionSelectionMode === "LEGACY_FIXED"
    && contentTypes.some((type) => type === "QUIZ" || type === "ESSAY" || type === "CODING");
  const publishMutation = useMutation({
    mutationFn: (id: string) => assessmentApi.publish(id),
    onSuccess: async (published) => {
      onOpenChange(false);
      await queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Assessment published. The configuration for this version is now locked.");
      navigate("/assessments/" + published.id);
    },
    onError: (error: unknown) => {
      toast.error(getAssessmentErrorMessage(error, "Unable to publish the assessment."));
    },
  });

  return (
    <Dialog open={!!assessment} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Publish this draft?</DialogTitle>
          <DialogDescription className="pt-2 leading-6">
            Publishing locks the bank allocations, scoring configuration and required questions for “{assessment?.title}”.
            It does not select the remaining questions. Editing after publishing creates a new Draft version.
          </DialogDescription>
        </DialogHeader>
        {latestQuery.isFetching && <p className="text-sm text-muted-foreground">Checking the latest draft…</p>}
        {latestQuery.isError && <div role="alert" className="space-y-2 text-sm text-destructive">
          <p>Unable to check the latest draft.</p>
          <Button variant="outline" onClick={() => latestQuery.refetch()}>Retry</Button>
        </div>}
        {latestQuery.isSuccess && !latestQuery.isFetching && unknownSelectionMode && <p role="alert" className="text-sm text-destructive">
          The backend response is missing questionSelectionMode. Restart the updated assessment backend and reload before publishing.
        </p>}
        {latestQuery.isSuccess && !latestQuery.isFetching && needsReview && <div className="space-y-2 text-sm">
          <p>This older draft needs its required question list reviewed before publishing.</p>
          <Button variant="outline" onClick={() => {
            onOpenChange(false);
            navigate("/assessments/create?draftId=" + assessment!.id);
          }}>Review required questions</Button>
        </div>}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={publishMutation.isPending}>
            Cancel
          </Button>
          <Button
            disabled={!currentAssessment || currentAssessment.status !== "DRAFT" || publishMutation.isPending || latestQuery.isFetching || !latestQuery.isSuccess || needsReview || unknownSelectionMode}
            onClick={() => { if (assessment) publishMutation.mutate(assessment.id); }}
          >
            <Send className="h-4 w-4" /> {publishMutation.isPending ? "Publishing..." : "Publish"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
