import { BankScoreBreakdown } from "@/features/testmanagement/components/BankScoreBreakdown";
import { CodeReviewCard } from "@/features/testmanagement/components/CodeReviewCard";
import { ManualGradeForm } from "@/features/testmanagement/components/ManualGradeForm";
import { renderQuestionContent } from "@/features/testmanagement/components/exam/ExamQuestionCard";
import type {
  AttemptGradingChoiceDTO,
  AttemptGradingDTO,
  AttemptGradingItemDTO,
  ManualGradeRequest,
} from "@/features/testmanagement/types/attemptGrading";
import {
  defaultFilter,
  isManual,
  type ItemFilter,
  canRelease,
  itemKindLabel,
  itemScoreLabel,
  needsGrading,
  submitReasonLabel,
  visibleItems,
  wordLimitState,
  wordLimitText,
} from "@/features/testmanagement/utils/attemptGrading.utils";
import { wordCount } from "@/features/testmanagement/utils/attemptText";
import {
  formatDateTime,
  scoreView,
} from "@/features/testmanagement/utils/candidateGroup.utils";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader } from "@/shared/components/ui/card";
import { cn } from "@/shared/lib/utils";
import { useState } from "react";

export type ReleaseResult = () => Promise<void>;

export type SaveGrade = (
  item: AttemptGradingItemDTO,
  input: ManualGradeRequest,
) => Promise<void>;

function ChoiceList({ choices }: { choices: AttemptGradingChoiceDTO[] }) {
  if (!choices.length) {
    return (
      <p className="text-sm text-muted-foreground">
        This question has no answer options.
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {choices.map((choice, index) => (
        <li
          key={index}
          className={cn(
            "flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-sm",
            choice.selected &&
              choice.correct &&
              "border-emerald-300 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/40",
            choice.selected &&
              !choice.correct &&
              "border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/40",
            !choice.selected &&
              choice.correct &&
              "border-dashed border-emerald-200 dark:border-emerald-800",
          )}
        >
          <span className="min-w-0 flex-1">{choice.text}</span>
          {choice.selected && <Badge variant="outline">Selected</Badge>}
          {choice.correct && (
            <Badge
              variant="outline"
              className="border-emerald-300 text-emerald-700 dark:border-emerald-700 dark:text-emerald-400"
            >
              Correct answer
            </Badge>
          )}
        </li>
      ))}
      {!choices.some((choice) => choice.selected) && (
        <li className="text-sm text-muted-foreground">
          No option was selected.
        </li>
      )}
    </ul>
  );
}

function TextAnswer({ item }: { item: AttemptGradingItemDTO }) {
  const text = item.answerText ?? "";
  const answered = text.trim().length > 0;
  const words = wordCount(text);
  const limits = wordLimitText(item);
  const state = wordLimitState(item, words);
  return (
    <div className="space-y-2">
      {answered ? (
        <p className="max-h-96 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border bg-muted/30 p-4 text-sm leading-6">
          {text}
        </p>
      ) : (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          No answer was submitted.
        </p>
      )}
      <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {words} {words === 1 ? "word" : "words"}
        </span>
        {limits && (
          <span
            className={cn(
              state !== "within" &&
                "font-medium text-amber-700 dark:text-amber-400",
            )}
          >
            {limits}
            {state === "below" && " (below the minimum)"}
            {state === "above" && " (above the maximum)"}
          </span>
        )}
      </div>
      {item.type === "QUIZ" && item.expectedAnswer && (
        <p className="text-xs text-muted-foreground">
          Expected answer:{" "}
          <span className="font-medium text-foreground">
            {item.expectedAnswer}
          </span>
        </p>
      )}
    </div>
  );
}

function ItemAnswer({ item }: { item: AttemptGradingItemDTO }) {
  if (item.type === "CODING") {
    return <CodeReviewCard item={item} />;
  }
  if (item.type === "ESSAY" || item.quizType === "SHORT_ANSWER") {
    return <TextAnswer item={item} />;
  }
  return <ChoiceList choices={item.choices} />;
}

function GradedSummary({
  item,
  canGrade,
  onChange,
}: {
  item: AttemptGradingItemDTO;
  canGrade: boolean;
  onChange: () => void;
}) {
  return (
    <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 text-sm dark:border-emerald-800 dark:bg-emerald-950/30">
      <p className="font-medium">
        Graded{item.gradedByName ? " by " + item.gradedByName : ""}
        {item.manualGradedAt ? " · " + formatDateTime(item.manualGradedAt) : ""}
        {item.manualVersion > 1 ? " · version " + item.manualVersion : ""}
      </p>
      {item.manualComment ? (
        <p className="whitespace-pre-wrap break-words text-muted-foreground">
          {item.manualComment}
        </p>
      ) : (
        <p className="text-muted-foreground">No comment.</p>
      )}
      {canGrade && (
        <Button type="button" size="sm" variant="outline" onClick={onChange}>
          Change grade
        </Button>
      )}
    </div>
  );
}

function ItemCard({
  item,
  canGrade,
  onSaveGrade,
}: {
  item: AttemptGradingItemDTO;
  canGrade: boolean;
  onSaveGrade: SaveGrade;
}) {
  const [editing, setEditing] = useState(false);
  const save: SaveGrade = async (target, input) => {
    await onSaveGrade(target, input);
    setEditing(false);
  };
  return (
    <Card>
      <CardHeader className="gap-3 sm:flex sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold">Question {item.orderIndex}</span>
          <span className="text-muted-foreground">{itemKindLabel(item)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">{itemScoreLabel(item)}</span>
          {needsGrading(item) && (
            <Badge variant="outline">Waiting for grading</Badge>
          )}
          {item.status === "AUTO_GRADED" && (
            <Badge variant="secondary">Auto-graded</Badge>
          )}
          {item.status === "MANUAL_GRADED" && (
            <Badge variant="secondary">Graded by a person</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="text-sm leading-6">
          {renderQuestionContent(item.prompt)}
        </div>
        <ItemAnswer item={item} />
        {needsGrading(item) && canGrade && (
          <ManualGradeForm item={item} onSave={save} />
        )}
        {item.status === "MANUAL_GRADED" &&
          (editing ? (
            <ManualGradeForm
              item={item}
              onSave={save}
              onCancel={() => setEditing(false)}
            />
          ) : (
            <GradedSummary
              item={item}
              canGrade={canGrade}
              onChange={() => setEditing(true)}
            />
          ))}
      </CardContent>
    </Card>
  );
}

export function AttemptGradingPanel({
  grading,
  canGrade = false,
  onSaveGrade,
  onRelease,
}: {
  grading: AttemptGradingDTO;
  canGrade?: boolean;
  onSaveGrade: SaveGrade;
  onRelease?: ReleaseResult;
}) {
  const [releasing, setReleasing] = useState(false);
  const [filter, setFilter] = useState<ItemFilter>(() =>
    defaultFilter(grading),
  );
  const view = scoreView(grading);
  const manualCount = grading.items.filter(isManual).length;
  const shown = visibleItems(grading.items, filter);

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="gap-4 sm:flex sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl leading-none font-semibold tracking-tight">
              {grading.candidateName}
            </h1>
            {grading.candidateEmail && (
              <p className="text-sm text-muted-foreground">
                {grading.candidateEmail}
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              Attempt {grading.attemptNumber} ·{" "}
              {formatDateTime(grading.submittedAt)} ·{" "}
              {submitReasonLabel(grading.submitReason)}
            </p>
          </div>
          <div className="space-y-1 sm:text-right">
            <div className="flex items-center gap-2 sm:justify-end">
              <span
                className={cn(
                  "text-2xl font-semibold",
                  view.score === "—" && "text-muted-foreground",
                )}
              >
                {view.score}
              </span>
              {view.status && <Badge variant="outline">{view.status}</Badge>}
            </div>
            {view.scoreTitle && (
              <p className="text-xs text-muted-foreground">{view.scoreTitle}</p>
            )}
            {canGrade && onRelease && canRelease(grading) && (
              <Button
                size="sm"
                disabled={releasing}
                onClick={async () => {
                  setReleasing(true);
                  try {
                    await onRelease();
                  } finally {
                    setReleasing(false);
                  }
                }}
              >
                Release result
              </Button>
            )}
          </div>
        </CardHeader>
        {grading.scoreStatus === "UNAVAILABLE" && (
          <CardContent>
            <p className="text-sm text-amber-700 dark:text-amber-400">
              The grading service could not be reached, so scores are not shown.
              The answers below are complete.
            </p>
          </CardContent>
        )}
        {grading.scoreStatus === "NOT_GRADED" && (
          <CardContent>
            <p className="text-sm text-muted-foreground">
              This attempt has not been graded yet. Grading starts a few seconds
              after the attempt is submitted.
            </p>
          </CardContent>
        )}
      </Card>

      <BankScoreBreakdown banks={grading.banks} />

      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={filter === "manual" ? "default" : "outline"}
          onClick={() => setFilter("manual")}
        >
          Manual grading ({manualCount})
        </Button>
        <Button
          size="sm"
          variant={filter === "all" ? "default" : "outline"}
          onClick={() => setFilter("all")}
        >
          All questions ({grading.items.length})
        </Button>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          No question in this attempt needs a person to grade it.
        </p>
      ) : (
        shown.map((item) => (
          <ItemCard
            key={item.assessmentQuestionId}
            item={item}
            canGrade={canGrade}
            onSaveGrade={onSaveGrade}
          />
        ))
      )}
    </div>
  );
}
