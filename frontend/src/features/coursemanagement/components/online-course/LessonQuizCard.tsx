import type { OnlineLesson } from "@/features/coursemanagement/types/online-course.types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { cn } from "@/shared/lib/utils";
import {
  Award,
  CheckCircle2,
  Clock,
  HelpCircle,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { useState } from "react";

interface LessonQuizCardProps {
  lesson: OnlineLesson;
  bestScore?: number;
  isCompleted: boolean;
  isSubmitting?: boolean;
  onSubmitQuiz: (scorePercent: number) => void;
}

export function LessonQuizCard({
  lesson,
  bestScore,
  isCompleted,
  isSubmitting = false,
  onSubmitQuiz,
}: LessonQuizCardProps) {
  const quiz = lesson.quizMeta;
  const questions = quiz?.questions ?? [];
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [submittedScore, setSubmittedScore] = useState<number | null>(null);

  if (!quiz || questions.length === 0) {
    return (
      <Card className="py-6">
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>This quiz references Assessment #{lesson.assessmentId ?? "TBD"}.</p>
        </CardContent>
      </Card>
    );
  }

  const allAnswered = questions.every((q) => selectedAnswers[q.id] !== undefined);
  const passingScore = quiz.passingScore;
  const passedLatest = submittedScore !== null && submittedScore >= passingScore;

  const handleGrade = () => {
    const correctCount = questions.filter(
      (q) => selectedAnswers[q.id] === q.correctIndex,
    ).length;
    const scorePercent = Math.round((correctCount / questions.length) * 100);
    setSubmittedScore(scorePercent);
    onSubmitQuiz(scorePercent);
  };

  const handleRetake = () => {
    setSelectedAnswers({});
    setSubmittedScore(null);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card className="rounded-lg border-slate-200 bg-white py-5 shadow-none">
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="outline" className="border-slate-200 text-slate-700">
              <HelpCircle className="h-3.5 w-3.5 text-blue-700" />
              Graded Knowledge Check
            </Badge>
            {bestScore !== undefined ? (
              <Badge
                className={
                  isCompleted
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-700 text-white"
                }
              >
                <Award className="h-3.5 w-3.5" />
                Best Score: {bestScore}%
              </Badge>
            ) : null}
          </div>
          <CardTitle className="mt-2 text-xl">{lesson.title}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-5 text-sm text-muted-foreground">
          <span>{questions.length} questions</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-4 w-4" />
            {quiz.timeLimitMinutes} min suggested
          </span>
          <span>Passing grade: {passingScore}%</span>
        </CardContent>
      </Card>

      {submittedScore !== null ? (
        <Card
          className={cn(
            "py-4",
            passedLatest
              ? "border-emerald-300 bg-emerald-50/70"
              : "border-rose-300 bg-rose-50/70",
          )}
        >
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {passedLatest ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              ) : (
                <XCircle className="h-6 w-6 text-rose-600" />
              )}
              <div>
                <p className="font-semibold text-foreground">
                  {passedLatest
                    ? `Passed with ${submittedScore}%!`
                    : `Scored ${submittedScore}% — ${passingScore}% needed to pass`}
                </p>
                <p className="text-xs text-muted-foreground">
                  {passedLatest
                    ? "This lesson has been marked complete automatically."
                    : "Review the explanations below and try again."}
                </p>
              </div>
            </div>
            <Button type="button" size="sm" variant="outline" onClick={handleRetake}>
              <RotateCcw className="h-3.5 w-3.5" />
              Retake Quiz
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <div className="space-y-4">
        {questions.map((question, qIndex) => {
          const chosenIndex = selectedAnswers[question.id];
          const showReview = submittedScore !== null;

          return (
            <Card key={question.id} className="py-5">
              <CardContent className="space-y-4">
                <p className="font-medium text-foreground">
                  {qIndex + 1}. {question.prompt}
                </p>

                <div className="space-y-2">
                  {question.options.map((option, optIdx) => {
                    const isSelected = chosenIndex === optIdx;
                    const isCorrectOption = optIdx === question.correctIndex;

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={showReview}
                        onClick={() =>
                          setSelectedAnswers((prev) => ({
                            ...prev,
                            [question.id]: optIdx,
                          }))
                        }
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors",
                          !showReview && isSelected && "border-blue-600 bg-blue-50 text-blue-950",
                          !showReview && !isSelected && "hover:bg-muted/50",
                          showReview && isCorrectOption && "border-emerald-500 bg-emerald-50/70 text-emerald-950",
                          showReview &&
                            isSelected &&
                            !isCorrectOption &&
                            "border-rose-400 bg-rose-50/70 text-rose-950",
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs font-medium",
                            isSelected
                              ? "border-blue-700 bg-blue-700 text-white"
                              : "border-muted-foreground/40 text-muted-foreground",
                          )}
                        >
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span className="flex-1">{option}</span>
                      </button>
                    );
                  })}
                </div>

                {showReview && question.explanation ? (
                  <p className="rounded-lg bg-muted/60 px-3.5 py-2.5 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">Explanation: </span>
                    {question.explanation}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {submittedScore === null ? (
        <div className="flex justify-end">
          <Button
            type="button"
            disabled={!allAnswered || isSubmitting}
            className="bg-blue-700 text-white hover:bg-blue-800"
            onClick={handleGrade}
          >
            {isSubmitting ? "Submitting..." : "Submit Answers"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
