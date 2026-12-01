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
import { useMutation, useQueryClient } from "@tanstack/react-query";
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
  const publishMutation = useMutation({
    mutationFn: (id: string) => assessmentApi.publish(id),
    onSuccess: async (published) => {
      onOpenChange(false);
      await queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Assessment published and questions have been finalized.");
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
            The system will select and finalize questions for “{assessment?.title}”. Editing it after publishing
            will create a new DRAFT version.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={publishMutation.isPending}>
            Cancel
          </Button>
          <Button
            disabled={!assessment || assessment.status !== "DRAFT" || publishMutation.isPending}
            onClick={() => { if (assessment) publishMutation.mutate(assessment.id); }}
          >
            <Send className="h-4 w-4" /> {publishMutation.isPending ? "Publishing..." : "Publish"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
