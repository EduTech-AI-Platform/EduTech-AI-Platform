import { assessmentApi } from "@/features/testmanagement/api/assessment.api";
import type {
  AssessmentContentType,
  AssessmentDTO,
  AssessmentQuestionCandidate,
  QuestionDifficulty,
  QuestionType,
} from "@/features/testmanagement/types";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Plus, Save, Search, Trash2 } from "lucide-react";
import { type DragEvent, type FormEvent, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

type Props = {
  assessment: AssessmentDTO;
  onBack: () => void;
  onNext: () => void;
  onSelectionChanged: () => void;
};

const questionTypes = (types: AssessmentContentType[]): QuestionType[] =>
  types.filter((type): type is QuestionType => type === "QUIZ" || type === "ESSAY" || type === "CODING");

function QuestionPreview({ item }: { item: AssessmentQuestionCandidate }) {
  const question = item.question;
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
        <span>{question.type ?? "Question"}</span>
        <span>{question.difficulty ?? "Difficulty unavailable"}</span>
        <span>Revision {question.revisionNumber ?? "?"}</span>
      </div>
      <p className="whitespace-pre-wrap font-medium">{question.content || "Question content unavailable"}</p>
      {!!question.options?.length && (
        <ul className="space-y-1">
          {question.options.map((option, index) => (
            <li key={option.id ?? index} className={option.isCorrect ? "font-medium text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}>
              {index + 1}. {option.content || "—"}{option.isCorrect ? " · Correct" : ""}
            </li>
          ))}
        </ul>
      )}
      {question.answer && <p className="whitespace-pre-wrap"><strong>Answer:</strong> {question.answer}</p>}
      {question.explanation && <p className="whitespace-pre-wrap text-muted-foreground"><strong>Explanation:</strong> {question.explanation}</p>}
      {question.codingConfig?.testCases?.length ? (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">Coding test cases ({question.codingConfig.testCases.length})</summary>
          <ul className="mt-2 space-y-2">
            {question.codingConfig.testCases.map((testCase, index) => (
              <li key={index} className="rounded-md border p-2">
                <span>{testCase.visibility}: </span>
                <span className="whitespace-pre-wrap">{testCase.input} → {testCase.expectedOutput}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

export function AssessmentQuestionPicker({ assessment, onBack, onNext, onSelectionChanged }: Props) {
  const banks = assessment.banks ?? [];
  const types = questionTypes(assessment.contentTypes?.length
    ? assessment.contentTypes
    : [assessment.type as AssessmentContentType]);
  const [bankId, setBankId] = useState(banks[0]?.bankId ?? "");
  const [type, setType] = useState<QuestionType | "">("");
  const [difficulty, setDifficulty] = useState<QuestionDifficulty | "">("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<AssessmentQuestionCandidate[]>([]);
  const [loadedSelection, setLoadedSelection] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [draggedQuestion, setDraggedQuestion] = useState<AssessmentQuestionCandidate | null>(null);
  const [backPending, setBackPending] = useState(false);

  useEffect(() => {
    if (banks.some((bank) => bank.bankId === bankId)) return;
    const nextBankId = banks[0]?.bankId ?? "";
    if (nextBankId !== bankId) {
      setBankId(nextBankId);
      setPage(0);
    }
  }, [bankId, banks]);

  const selectedQuery = useQuery({
    queryKey: ["assessment", assessment.id, "selected-questions"],
    queryFn: () => assessmentApi.getSelectedQuestions(assessment.id),
  });
  useEffect(() => {
    if (!loadedSelection && selectedQuery.data) {
      setSelected(selectedQuery.data);
      setLoadedSelection(true);
    }
  }, [loadedSelection, selectedQuery.data]);

  const candidatesQuery = useQuery({
    queryKey: ["assessment", assessment.id, "question-candidates", bankId, type, difficulty, search, page],
    queryFn: () => assessmentApi.getQuestionCandidates(assessment.id, {
      bankId,
      type: type || undefined,
      difficulty: difficulty || undefined,
      search: search || undefined,
      page,
      size: 20,
    }),
    enabled: !!bankId,
  });

  const counts = useMemo(() => {
    const byBank = new Map<string, number>();
    const byBankDifficulty = new Map<string, Map<QuestionDifficulty, number>>();
    for (const item of selected) {
      if (item.question.bankId) byBank.set(item.question.bankId, (byBank.get(item.question.bankId) ?? 0) + 1);
      const bankId = item.question.bankId;
      const level = item.question.difficulty as QuestionDifficulty | undefined;
      if (bankId && level) {
        const difficultyCounts = byBankDifficulty.get(bankId) ?? new Map<QuestionDifficulty, number>();
        difficultyCounts.set(level, (difficultyCounts.get(level) ?? 0) + 1);
        byBankDifficulty.set(bankId, difficultyCounts);
      }
    }
    return { byBank, byBankDifficulty };
  }, [selected]);

  const configuredCount = (bankId: string, level: QuestionDifficulty) => {
    const bank = banks.find((entry) => entry.bankId === bankId);
    if (!bank) return 0;
    if (level === "EASY") return bank.easyCount ?? 0;
    if (level === "MEDIUM") return bank.mediumCount ?? 0;
    return bank.hardCount ?? 0;
  };
  const selectedWithinQuota = selected.length <= (assessment.questionCount ?? 0)
    && selected.every((item) => !!item.question.bankId
      && banks.some((bank) => bank.bankId === item.question.bankId))
    && banks.every((bank) => {
      const difficultyCounts = counts.byBankDifficulty.get(bank.bankId);
      return (counts.byBank.get(bank.bankId) ?? 0) <= bank.questionCount
        && (["EASY", "MEDIUM", "HARD"] as QuestionDifficulty[])
          .every((level) => (difficultyCounts?.get(level) ?? 0) <= configuredCount(bank.bankId, level));
    });

  const selectionPayload = () => ({
    questions: selected.map(({ questionId, revisionId }) => ({ questionId, revisionId })),
    complete: false,
  });
  const saveMutation = useMutation({
    mutationFn: (_continueAfterSave: boolean) => assessmentApi.saveSelectedQuestions(assessment.id, selectionPayload()),
    onSuccess: (items, continueAfterSave) => {
      setSelected(items);
      setDirty(false);
      if (continueAfterSave) onNext();
      else toast.success("Required questions saved to the draft.");
    },
    onError: (error: unknown) => toast.error(getAssessmentErrorMessage(error, "Unable to save selected questions.")),
  });
  const addQuestion = (item: AssessmentQuestionCandidate) => {
    const bank = banks.find((entry) => entry.bankId === item.question.bankId);
    const level = item.question.difficulty as QuestionDifficulty | undefined;
    if (!bank || !level || !types.includes(item.question.type as QuestionType)) {
      toast.error("Question does not match the selected bank, type, or difficulty.");
      return;
    }
    if (selected.some((entry) => entry.questionId === item.questionId)) {
      toast.error("Question is already selected.");
      return;
    }
    const bankDifficultyCount = counts.byBankDifficulty.get(bank.bankId)?.get(level) ?? 0;
    if (selected.length >= (assessment.questionCount ?? 0)
      || (counts.byBank.get(bank.bankId) ?? 0) >= bank.questionCount
      || bankDifficultyCount >= configuredCount(bank.bankId, level)) {
      toast.error("Adding this question would exceed its bank or difficulty quota.");
      return;
    }
    setSelected((current) => [...current, { ...item, orderIndex: current.length + 1 }]);
    setDirty(true);
    onSelectionChanged();
  };
  const reorder = (from: number, to: number) => {
    if (to < 0 || to >= selected.length) return;
    const next = [...selected];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setSelected(next.map((entry, index) => ({ ...entry, orderIndex: index + 1 })));
    setDirty(true);
    onSelectionChanged();
  };
  const remove = (index: number) => {
    setSelected((current) => current.filter((_, itemIndex) => itemIndex !== index)
      .map((item, itemIndex) => ({ ...item, orderIndex: itemIndex + 1 })));
    setDirty(true);
    onSelectionChanged();
  };
  const back = async () => {
    if (dirty) {
      setBackPending(true);
      try {
        await assessmentApi.saveSelectedQuestions(assessment.id, selectionPayload());
        setDirty(false);
      } catch (error) {
        toast.error(getAssessmentErrorMessage(error, "Unable to save selected questions."));
        setBackPending(false);
        return;
      }
      setBackPending(false);
    }
    onBack();
  };
  const searchQuestions = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(0);
  };
  const dropQuestion = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (draggedQuestion) addQuestion(draggedQuestion);
    setDraggedQuestion(null);
  };
  const busy = saveMutation.isPending || backPending;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Choose assessment questions</h2>
          <p className="text-sm text-muted-foreground">Add questions that must appear in the assessment. Remaining questions are selected at publish time. Answers are visible to assessment authors.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={back} disabled={busy}>
            <ArrowLeft className="h-4 w-4" /> Edit configuration
          </Button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(330px,0.85fr)]">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Question library</CardTitle>
            <CardDescription>Active questions from the banks configured in the previous step.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-3">
              <select value={bankId} onChange={(event) => { setBankId(event.target.value); setPage(0); }} aria-label="Question bank" className="h-9 rounded-md border border-input bg-background px-3 text-sm">
                {banks.map((bank) => <option key={bank.bankId} value={bank.bankId}>{bank.bankName || bank.bankId}</option>)}
              </select>
              <select value={type} onChange={(event) => { setType(event.target.value as QuestionType | ""); setPage(0); }} aria-label="Question type" className="h-9 rounded-md border border-input bg-background px-3 text-sm">
                <option value="">All types</option>
                {types.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
              <select value={difficulty} onChange={(event) => { setDifficulty(event.target.value as QuestionDifficulty | ""); setPage(0); }} aria-label="Question difficulty" className="h-9 rounded-md border border-input bg-background px-3 text-sm">
                <option value="">All difficulties</option>
                <option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option>
              </select>
            </div>
            <form onSubmit={searchQuestions} className="flex gap-2">
              <Input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search question content..." aria-label="Search questions" />
              <Button type="submit" variant="outline"><Search className="h-4 w-4" /> Search</Button>
            </form>
            {candidatesQuery.isLoading ? <p className="text-sm text-muted-foreground">Loading questions...</p>
              : candidatesQuery.isError ? <div className="space-y-2 text-sm text-destructive"><p>{getAssessmentErrorMessage(candidatesQuery.error, "Unable to load questions.")}</p><Button type="button" variant="outline" onClick={() => candidatesQuery.refetch()}>Retry</Button></div>
                : !candidatesQuery.data?.content.length ? <p className="text-sm text-muted-foreground">No matching questions in this bank.</p>
                  : <div className="space-y-3">{candidatesQuery.data.content.map((item) => (
                    <div key={item.questionId} draggable={!busy && loadedSelection} onDragStart={() => setDraggedQuestion(item)} onDragEnd={() => setDraggedQuestion(null)} className="rounded-lg border p-3">
                      <QuestionPreview item={item} />
                      <Button type="button" size="sm" variant="outline" className="mt-3" disabled={busy || !loadedSelection || selected.some((entry) => entry.questionId === item.questionId)} onClick={() => addQuestion(item)}><Plus className="h-4 w-4" /> Add to assessment</Button>
                    </div>
                  ))}</div>}
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>Page {page + 1} of {Math.max(1, candidatesQuery.data?.totalPages ?? 1)}</span>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
                <Button type="button" variant="outline" size="sm" disabled={page + 1 >= (candidatesQuery.data?.totalPages ?? 0)} onClick={() => setPage(page + 1)}>Next</Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Selected questions: {selected.length}/{assessment.questionCount ?? 0}</CardTitle>
            <CardDescription>These manually added questions are required. The remaining configured slots are filled when the assessment is published.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4" onDragOver={(event) => event.preventDefault()} onDrop={dropQuestion}>
            <div className="flex flex-wrap gap-2 text-xs">
              {banks.map((bank) => <span key={bank.bankId} className="rounded-md border px-2 py-1">
                {bank.bankName || "Bank"}: {counts.byBank.get(bank.bankId) ?? 0}/{bank.questionCount}
                {` · E ${counts.byBankDifficulty.get(bank.bankId)?.get("EASY") ?? 0}/${bank.easyCount ?? 0}`}
                {` · M ${counts.byBankDifficulty.get(bank.bankId)?.get("MEDIUM") ?? 0}/${bank.mediumCount ?? 0}`}
                {` · H ${counts.byBankDifficulty.get(bank.bankId)?.get("HARD") ?? 0}/${bank.hardCount ?? 0}`}
              </span>)}
            </div>
            {selectedQuery.isLoading ? <p className="text-sm text-muted-foreground">Loading saved selection...</p>
              : selectedQuery.isError ? <div className="space-y-2 text-sm text-destructive"><p>{getAssessmentErrorMessage(selectedQuery.error, "Unable to load saved questions.")}</p><Button type="button" variant="outline" onClick={() => selectedQuery.refetch()}>Retry</Button></div>
                : !selected.length ? <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Drop questions here or select them from the library.</p>
                  : selected.map((item, index) => (
                    <div key={item.questionId} className="rounded-lg border p-3">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-muted-foreground">Question {index + 1}</span>
                        <div className="flex gap-1">
                          <Button type="button" size="icon" variant="ghost" aria-label="Move up" disabled={busy || index === 0} onClick={() => reorder(index, index - 1)}><ArrowUp className="h-4 w-4" /></Button>
                          <Button type="button" size="icon" variant="ghost" aria-label="Move down" disabled={busy || index === selected.length - 1} onClick={() => reorder(index, index + 1)}><ArrowDown className="h-4 w-4" /></Button>
                          <Button type="button" size="icon" variant="ghost" aria-label="Remove question" disabled={busy} onClick={() => remove(index)}><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </div>
                      <QuestionPreview item={item} />
                    </div>
                  ))}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{selectedWithinQuota ? "Required questions fit the configured bank and difficulty quotas; remaining slots will be filled at publish." : "Remove questions that exceed a bank or difficulty quota."}{dirty ? " Unsaved changes." : ""}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={back}><ArrowLeft className="h-4 w-4" /> Back</Button>
          <Button type="button" variant="outline" disabled={busy || !loadedSelection || !dirty} onClick={() => saveMutation.mutate(false)}><Save className="h-4 w-4" /> Save selection</Button>
          <Button type="button" disabled={busy || !loadedSelection || !selectedWithinQuota} onClick={() => dirty ? saveMutation.mutate(true) : onNext()}>Next: Policy <ArrowRight className="h-4 w-4" /></Button>
        </div>
      </div>
    </div>
  );
}
