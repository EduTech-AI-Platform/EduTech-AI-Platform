import type {
  AttemptGradingItemDTO,
  ManualGradeRequest,
} from "@/features/testmanagement/types/attemptGrading";
import { checkScore } from "@/features/testmanagement/utils/attemptGrading.utils";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { useState } from "react";

const MAX_COMMENT = 2000;
const MAX_REASON = 500;

export function ManualGradeForm({
  item,
  onSave,
  onCancel,
}: {
  item: AttemptGradingItemDTO;
  onSave: (
    item: AttemptGradingItemDTO,
    input: ManualGradeRequest,
  ) => Promise<void>;
  onCancel?: () => void;
}) {
  const changing = item.manualVersion > 0;
  const [score, setScore] = useState(
    item.awarded != null ? item.awarded.toFixed(2) : "",
  );
  const [comment, setComment] = useState(item.manualComment ?? "");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const check = checkScore(score, item.points);
  const reasonMissing = changing && reason.trim().length === 0;
  const idPrefix = "grade-" + item.assessmentQuestionId;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (check.value == null || reasonMissing) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(item, {
        score: check.value,
        comment: comment.trim(),
        reason: reason.trim(),
        expectedVersion: item.manualVersion,
      });
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Could not save the grade.",
      );
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="space-y-3 rounded-lg border bg-muted/20 p-4"
      aria-label={"Grade question " + (item.orderIndex + 1)}
    >
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <div className="space-y-1.5">
          <label htmlFor={idPrefix + "-score"} className="text-sm font-medium">
            Score (max {item.points.toFixed(2)})
          </label>
          <Input
            id={idPrefix + "-score"}
            inputMode="decimal"
            autoComplete="off"
            value={score}
            disabled={saving}
            aria-invalid={touched && check.error != null}
            onChange={(event) => setScore(event.target.value)}
          />
          {touched && check.error && (
            <p className="text-xs text-destructive">{check.error}</p>
          )}
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor={idPrefix + "-comment"}
            className="text-sm font-medium"
          >
            Comment{" "}
            <span className="font-normal text-muted-foreground">
              (optional)
            </span>
          </label>
          <textarea
            id={idPrefix + "-comment"}
            value={comment}
            maxLength={MAX_COMMENT}
            disabled={saving}
            rows={2}
            onChange={(event) => setComment(event.target.value)}
            className="min-h-16 w-full resize-y rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          />
        </div>
      </div>

      {changing && (
        <div className="space-y-1.5">
          <label htmlFor={idPrefix + "-reason"} className="text-sm font-medium">
            Reason for changing the grade
          </label>
          <Input
            id={idPrefix + "-reason"}
            value={reason}
            maxLength={MAX_REASON}
            disabled={saving}
            aria-invalid={touched && reasonMissing}
            onChange={(event) => setReason(event.target.value)}
          />
          {touched && reasonMissing && (
            <p className="text-xs text-destructive">
              A reason is required when a grade is changed.
            </p>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? "Saving..." : changing ? "Save new grade" : "Save grade"}
        </Button>
        {onCancel && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={saving}
            onClick={onCancel}
          >
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
