import { useMemo, useState } from "react";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { questionApi } from "@/features/testmanagement/api/question_catalog.api";
import type { QuestionDTO } from "@/features/testmanagement/types/question_catalog";
import { AssessmentBankQuestionEditDialog } from "@/features/testmanagement/components/AssessmentBankQuestionEditDialog";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";

export interface AssessmentQuestionBankRef {
  id: string;
  name: string;
}

async function loadBankQuestions(bankId: string): Promise<QuestionDTO[]> {
  const first = await questionApi.getPage({ page: 0, size: 100 }, undefined, { ids: [], bankId });
  const questions = [...(first.content ?? first.items ?? [])];
  for (let page = 1; page < (first.totalPages ?? 1); page += 1) {
    const response = await questionApi.getPage({ page, size: 100 }, undefined, { ids: [], bankId });
    questions.push(...(response.content ?? response.items ?? []));
  }
  return questions;
}

export function AssessmentBankQuestionsPanel({ banks }: { banks: AssessmentQuestionBankRef[] }) {
  const queryClient = useQueryClient();
  const [editingQuestion, setEditingQuestion] = useState<QuestionDTO | null>(null);
  const bankQueries = useQueries({
    queries: banks.map((bank) => ({
      queryKey: ["assessment-bank-questions", bank.id],
      queryFn: () => loadBankQuestions(bank.id),
      enabled: Boolean(bank.id),
    })),
  });
  const questionCount = useMemo(() => bankQueries.reduce((total, query) => total + (query.data?.length ?? 0), 0), [bankQueries]);

  if (banks.length === 0) {
    return <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">This assessment has no question banks.</CardContent></Card>;
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold">Questions in assessment banks</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {questionCount} questions across {banks.length} banks. Editing a question creates a new revision in its bank.
        </p>
      </div>

      <div
        role="region"
        aria-label="Questions in assessment banks"
        tabIndex={0}
        className="max-h-[55vh] min-h-0 space-y-4 overflow-y-auto overscroll-contain pr-2 [scrollbar-width:thin]"
      >
      {banks.map((bank, bankIndex) => {
        const query = bankQueries[bankIndex];
        const questions = query.data ?? [];
        return (
          <Card key={bank.id}>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">{bank.name}</CardTitle>
                {!query.isLoading && !query.isError && <Badge variant="secondary">{questions.length} questions</Badge>}
              </div>
              <CardDescription>Questions in this bank are shared with other assessments that use it.</CardDescription>
            </CardHeader>
            <CardContent>
              {query.isLoading ? (
                <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">Loading questions…</p>
              ) : query.isError ? (
                <div className="space-y-3 rounded-md border border-dashed p-6 text-center">
                  <p className="text-sm text-destructive">Unable to load questions from this bank.</p>
                  <Button type="button" variant="outline" size="sm" onClick={() => query.refetch()}>Retry</Button>
                </div>
              ) : questions.length === 0 ? (
                <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">This bank has no questions.</p>
              ) : (
                <ol className="space-y-3">
                  {questions.map((question, index) => (
                    <li key={String(question.id)} className="rounded-lg border bg-muted/10 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <span className="text-xs text-muted-foreground">
                            Question {index + 1} · {question.type ?? "Question"} · Revision {question.revisionNumber ?? "—"}
                          </span>
                          <p className="mt-2 whitespace-pre-wrap text-sm font-medium">{question.content}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <Badge variant="outline">{question.difficulty ?? "No difficulty"}</Badge>
                          <Badge variant="secondary">{question.points ?? 0} pts</Badge>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={question.status === "ARCHIVED"}
                            onClick={() => setEditingQuestion(question)}
                          >
                            <Pencil className="h-4 w-4" /> Edit
                          </Button>
                        </div>
                      </div>
                      {!!question.options?.length && (
                        <ol className="mt-4 grid gap-2 border-t pt-3 sm:grid-cols-2">
                          {question.options
                            .slice()
                            .sort((left, right) => (left.orderIndex ?? 0) - (right.orderIndex ?? 0))
                            .map((option, optionIndex) => (
                              <li key={option.id ?? optionIndex} className={`flex items-start justify-between gap-3 rounded-md border px-3 py-2.5 text-sm ${option.isCorrect ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30" : "bg-background"}`}>
                                <span className="whitespace-pre-wrap">{optionIndex + 1}. {option.content}</span>
                                {option.isCorrect && <Badge variant="outline">Correct</Badge>}
                              </li>
                            ))}
                        </ol>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        );
      })}
      </div>

      <AssessmentBankQuestionEditDialog
        question={editingQuestion}
        open={Boolean(editingQuestion)}
        onOpenChange={(open) => { if (!open) setEditingQuestion(null); }}
        onSaved={async (question) => {
          await queryClient.invalidateQueries({ queryKey: ["assessment-bank-questions", question.bankId] });
          toast.success("Question updated. A new bank revision was created.");
          setEditingQuestion(null);
        }}
      />
    </div>
  );
}
