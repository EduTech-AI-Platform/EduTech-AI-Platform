import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Pencil } from "lucide-react";
import { useId, useState } from "react";
import type { PromptPlan } from "../../../types/lesson-media.types";
import { formatDuration } from "../../../utils/format-media";
import { copy, primary } from "../video-studio.copy";

export function OutlineReviewView({ plan, error, busy, onReload, onEdit, onFeedback, onProceed }: {
  plan?: PromptPlan;
  error: boolean;
  busy: boolean;
  onReload: () => void;
  onEdit: () => void;
  onFeedback: (feedback: string) => Promise<boolean>;
  onProceed: () => void;
}) {
  const feedbackId = useId();
  const [feedback, setFeedback] = useState("");
  const outline = plan?.outline;
  const missing = error || (plan && !outline);
  const total = outline?.sections.reduce((seconds, section) => seconds + section.estSec, 0);
  return (
    <section aria-label={copy.outlineReview} className="space-y-6 rounded-lg border border-slate-200 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 data-view-heading tabIndex={-1} className="font-semibold text-slate-900">{copy.outlineHeading}</h3>
          {total ? <p className="mt-1 text-xs text-slate-500">{copy.outlineTime(formatDuration(total))}</p> : null}
        </div>
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onEdit}>
          <Pencil className="size-4" aria-hidden />{copy.editPrompt}
        </Button>
      </div>
      {missing ? <div role="alert" className="space-y-3">
        <p className="text-sm">{copy.outlineFailed}</p>
        {error && <Button type="button" variant="outline" onClick={onReload}>{copy.retry}</Button>}
      </div> : !outline ? <p role="status" className="text-sm">{copy.outlineLoading}</p> : (
        <>
          <ol className="list-decimal divide-y divide-slate-200 pl-5 text-sm marker:text-slate-500">
            {outline.sections.map(section => {
              const purpose = copy.outlinePurposes[section.purpose as keyof typeof copy.outlinePurposes] ?? copy.outlineSection;
              return <li key={section.id} className="py-3 pl-1">
                <details>
                  <summary className="cursor-pointer text-slate-800">
                    <span className="font-medium">{purpose}</span>{section.title && ` · ${section.title}`}
                    <span className="ml-2 whitespace-nowrap text-xs text-slate-500">~{formatDuration(section.estSec)}</span>
                  </summary>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-600">
                    {section.keyPoints.map((point, index) => <li key={index}>{point}</li>)}
                  </ul>
                </details>
              </li>;
            })}
          </ol>
          {(plan?.feedbackCount ?? 0) < 3 ? (
            <form className="space-y-2 border-t border-slate-200 pt-4" onSubmit={async event => {
              event.preventDefault();
              if (!busy && feedback.trim() && await onFeedback(feedback.trim())) setFeedback("");
            }}>
              <label htmlFor={feedbackId} className="text-sm font-medium text-slate-700">{copy.outlineFeedback}</label>
              <div className="flex gap-3">
                <Input id={feedbackId} maxLength={2000} placeholder={copy.feedbackExample} value={feedback}
                  onChange={event => setFeedback(event.target.value)} />
                <Button type="submit" variant="outline" disabled={busy || !feedback.trim()}>{copy.sendFeedback}</Button>
              </div>
            </form>
          ) : <p role="status" className="text-sm text-slate-600">{copy.feedbackLimit}</p>}
          <div className="flex justify-end">
            <Button type="button" className={primary} disabled={busy} onClick={onProceed}>{copy.proceed}</Button>
          </div>
        </>
      )}
    </section>
  );
}
