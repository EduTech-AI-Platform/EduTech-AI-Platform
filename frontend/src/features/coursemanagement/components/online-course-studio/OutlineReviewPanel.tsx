import type { LessonOutline } from "@/features/coursemanagement/types/lesson-media.types";
import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { useId, useState } from "react";

interface OutlineReviewPanelProps {
  outline: LessonOutline;
  feedbackCount: number;
  busy: boolean;
  onFeedback: (feedback: string) => Promise<boolean>;
  onProceed: () => void;
}

export function OutlineReviewPanel({ outline, feedbackCount, busy, onFeedback, onProceed }: OutlineReviewPanelProps) {
  const inputId = useId();
  const [feedback, setFeedback] = useState("");
  const canSendFeedback = feedbackCount < 3;

  return (
    <section aria-label="Outline review" className="space-y-3 border-t pt-4 text-sm">
      <h3 className="font-semibold">Review the outline</h3>
      <p className="font-medium">{outline.title}</p>
      <p>{outline.hook}</p>
      <ol className="space-y-3">
        {outline.sections.map(section => (
          <li key={section.id} className="rounded-md border p-2">
            <p className="font-medium">{section.purpose} <span className="text-xs text-slate-600">({section.estSec}s)</span></p>
            <ul className="list-disc pl-4">
              {section.keyPoints.map((point, index) => <li key={index}>{point}</li>)}
            </ul>
            <p className="mt-1 text-xs text-slate-600">{section.visualIdea}</p>
          </li>
        ))}
      </ol>
      <p><span className="font-medium">Self-check question</span> {outline.checkQuestion.question}</p>
      <details>
        <summary className="cursor-pointer">Show answer</summary>
        <p>{outline.checkQuestion.answer}</p>
      </details>
      <form className="space-y-2" onSubmit={async event => {
        event.preventDefault();
        if (!busy && canSendFeedback && feedback.trim() && await onFeedback(feedback.trim())) setFeedback("");
      }}>
        <Label htmlFor={inputId}>Outline feedback</Label>
        <Textarea id={inputId} rows={3} maxLength={2000} value={feedback}
          disabled={busy || !canSendFeedback} onChange={event => setFeedback(event.target.value)} />
        <p className="text-xs text-slate-600">{3 - feedbackCount} feedback revisions remaining</p>
        <Button type="submit" variant="outline" disabled={busy || !canSendFeedback || !feedback.trim()}>
          Send feedback
        </Button>
      </form>
      <Button type="button" disabled={busy} onClick={onProceed}>Continue to video</Button>
    </section>
  );
}
