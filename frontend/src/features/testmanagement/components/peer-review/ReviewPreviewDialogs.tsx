import type { AssignedReviewPreview } from "../../types/assigned_review";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";

export function ReviewGuideDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Scoring guide</DialogTitle>
          <DialogDescription>
            Review each answer using the assigned immutable rubric.
          </DialogDescription>
        </DialogHeader>
        <ol className="list-decimal space-y-3 pl-5 text-sm leading-6">
          <li>Read all questions and answers in the submission.</li>
          <li>
            Compare each essay or coding answer with its corresponding rubric criteria.
          </li>
          <li>
            Score every criterion from zero to its maximum. Each question rubric has a maximum of 10 points; the awarded total does not have to equal 10.
          </li>
          <li>
            Comments are optional. Highlight strengths and areas for improvement respectfully.
          </li>
          <li>
            Check all scores before submitting. Submitted results are read-only in the current workflow.
          </li>
        </ol>
        <p className="rounded-lg bg-blue-50 p-3 text-xs leading-5 text-blue-900 dark:bg-blue-950 dark:text-blue-200">
          Unsubmitted scores persist while switching questions on this screen. Submit all reviews after scoring every criterion; leaving the page discards unsubmitted input.
        </p>
      </DialogContent>
    </Dialog>
  );
}


export function ReviewSubmissionPreviewDialog({ assignment, onClose }: { assignment?: AssignedReviewPreview; onClose: () => void }) {
  return <Dialog open={!!assignment} onOpenChange={open => { if (!open) onClose(); }}><DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-3xl"><DialogHeader><DialogTitle>View questions and rubric</DialogTitle><DialogDescription>{assignment?.assessmentTitle} · Read-only content</DialogDescription></DialogHeader><div className="space-y-5">{assignment?.answers.map((answer, index) => <section key={answer.id} className="space-y-3 rounded-lg bg-[#eff4ff] p-4 dark:bg-blue-950/30"><h2 className="font-semibold text-[#00288e] dark:text-blue-200">Question {index + 1} · {answer.type === "ESSAY" ? "Essay" : "Coding"}</h2><p className="whitespace-pre-wrap break-words text-sm leading-6">{answer.questionContent}</p><ul className="space-y-2 text-xs text-muted-foreground">{answer.rubric.criteria.map(criterion => <li key={criterion.id}>{criterion.name} · Maximum {criterion.maxScore} points</li>)}</ul><p className="text-xs font-medium">Maximum: 10 points per question · Version {answer.rubric.versionNumber ?? "Snapshot"}</p></section>)}</div></DialogContent></Dialog>;
}
