import { assessmentApi } from "@/features/testmanagement/api/assessment.api";
import { AssessmentCustomQuestionDialog } from "@/features/testmanagement/components/AssessmentCustomQuestionDialog";
import type {
  AssessmentCustomQuestionRequest,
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
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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

export function AssessmentQuestionPicker(props: Props) {
  return <AssessmentQuestionPickerContent key={props.assessment.id} {...props} />;
}

function AssessmentQuestionPickerContent({ assessment, onBack, onNext, onSelectionChanged }: Props) {
  const queryClient = useQueryClient();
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
  const [customQuestionOpen, setCustomQuestionOpen] = useState(false);
  const [requiredSelectionReviewed, setRequiredSelectionReviewed] = useState(false);
  const [convertedToConfiguration, setConvertedToConfiguration] = useState(false);
  const configurationQuery = useQuery({
    queryKey: ["assessments", "detail", assessment.id],
    queryFn: () => assessmentApi.getById(assessment.id),
    enabled: assessment.questionSelectionMode !== "POLICY_CONFIGURED",
    refetchOnMount: "always",
  });
  const selectionMode = convertedToConfiguration || assessment.questionSelectionMode === "POLICY_CONFIGURED" ? "POLICY_CONFIGURED"
    : (configurationQuery.data ?? assessment).questionSelectionMode;
  const legacyNeedsReview = selectionMode === "LEGACY_FIXED";
  const selectionModeUnknown = selectionMode !== "LEGACY_FIXED" && selectionMode !== "POLICY_CONFIGURED";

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
    refetchOnMount: "always",
  });
  useEffect(() => {
    if (!dirty && selectedQuery.isSuccess && selectedQuery.isFetchedAfterMount && selectedQuery.data) {
      setSelected([...selectedQuery.data].sort((left, right) => (left.orderIndex ?? 0) - (right.orderIndex ?? 0)));
      setLoadedSelection(true);
    }
  }, [dirty, selectedQuery.data, selectedQuery.isFetchedAfterMount, selectedQuery.isSuccess]);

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
      const bankId = item.replacementBankId ?? item.question.bankId;
      if (bankId) byBank.set(bankId, (byBank.get(bankId) ?? 0) + 1);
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
    && selected.every((item) => {
      const bankId = item.replacementBankId ?? item.question.bankId;
      return !!bankId && banks.some((bank) => bank.bankId === bankId)
        && types.includes(item.question.type as QuestionType)
        && (["EASY", "MEDIUM", "HARD"] as string[]).includes(item.question.difficulty ?? "");
    })
    && banks.every((bank) => {
      const difficultyCounts = counts.byBankDifficulty.get(bank.bankId);
      return (counts.byBank.get(bank.bankId) ?? 0) <= bank.questionCount
        && (["EASY", "MEDIUM", "HARD"] as QuestionDifficulty[])
          .every((level) => (difficultyCounts?.get(level) ?? 0) <= configuredCount(bank.bankId, level));
    });

  const selectionPayload = () => ({
    questions: selected.map(({ questionId, revisionId }) => ({ questionId, revisionId })),
    complete: false,
    confirmRequiredSelection: legacyNeedsReview && requiredSelectionReviewed,
  });
  const acceptSavedSelection = async (items: AssessmentQuestionCandidate[]) => {
    await queryClient.cancelQueries({ queryKey: ["assessment", assessment.id, "selected-questions"], exact: true });
    setSelected(items);
    queryClient.setQueryData(["assessment", assessment.id, "selected-questions"], items);
    setDirty(false);
    setConvertedToConfiguration(true);
    void queryClient.invalidateQueries({ queryKey: ["assessments", "detail", assessment.id] });
  };
  const saveMutation = useMutation({
    mutationFn: (_continueAfterSave: boolean) => {
      if (selectionModeUnknown) throw new Error("The assessment response is missing its storage mode. Update the assessment backend and reload.");
      return assessmentApi.saveSelectedQuestions(assessment.id, selectionPayload());
    },
    onSuccess: async (items, continueAfterSave) => {
      await acceptSavedSelection(items);
      if (continueAfterSave) onNext();
      else toast.success("Required questions saved to the draft.");
    },
    onError: (error: unknown) => toast.error(getAssessmentErrorMessage(error, "Unable to save selected questions.")),
  });
  const createCustomMutation = useMutation({
    mutationFn: ({ payload }: { payload: AssessmentCustomQuestionRequest }) => {
      if (selectionModeUnknown) throw new Error("Update the assessment backend and reload before adding custom questions.");
      if (legacyNeedsReview) throw new Error("Review and save the required question list first.");
      const level = payload.difficulty;
      const questionType = payload.type;
      const bank = banks.find((entry) => entry.bankId === payload.replacementBankId);
      const bankCount = counts.byBank.get(payload.replacementBankId) ?? 0;
      if (!bank || !level || !questionType || !types.includes(questionType) || selected.length >= (assessment.questionCount ?? 0)) {
        throw new Error("The custom question does not match the assessment configuration.");
      }
      const difficultyCount = counts.byBankDifficulty.get(payload.replacementBankId)?.get(level) ?? 0;
      if (bankCount >= bank.questionCount || difficultyCount >= configuredCount(payload.replacementBankId, level)) {
        throw new Error("The selected bank has no remaining quota for this difficulty.");
      }
      return assessmentApi.createCustomQuestion(assessment.id, payload);
    },
    onSuccess: async (created, { payload }) => {
      await queryClient.cancelQueries({ queryKey: ["assessment", assessment.id, "selected-questions"], exact: true });
      const customItem: AssessmentQuestionCandidate = {
        ...created,
        replacementBankId: payload.replacementBankId,
        isCustom: true,
        question: created.question,
      };
      setSelected((current) => current.some((item) => item.questionId === customItem.questionId)
        ? current
        : [...current, { ...customItem, orderIndex: current.length + 1 }]);
      queryClient.setQueryData<AssessmentQuestionCandidate[]>(["assessment", assessment.id, "selected-questions"], (current) => {
        if (!current || current.some((item) => item.questionId === customItem.questionId)) return current;
        return [...current, { ...customItem, orderIndex: current.length + 1 }];
      });
      setCustomQuestionOpen(false);
      onSelectionChanged();
      toast.success("Custom question added as a required question.");
    },
    onError: (error: unknown) => toast.error(getAssessmentErrorMessage(error, "Unable to add the custom question.")),
  });
  const bankTypesQuery = useQuery({
    queryKey: ["assessment", assessment.id, "custom-bank-types"],
    queryFn: () => assessmentApi.getBankOptions(types),
    enabled: customQuestionOpen,
  });
  const bankTypes = Object.fromEntries((bankTypesQuery.data ?? []).map((bank) => [bank.id, bank.questionType]));
  const remainingQuota = Object.fromEntries(banks.map((bank) => [bank.bankId,
    Object.fromEntries((["EASY", "MEDIUM", "HARD"] as QuestionDifficulty[]).map((level) => [level,
      Math.max(0, Math.min(configuredCount(bank.bankId, level) - (counts.byBankDifficulty.get(bank.bankId)?.get(level) ?? 0),
        bank.questionCount - (counts.byBank.get(bank.bankId) ?? 0), (assessment.questionCount ?? 0) - selected.length)),
    ])) as Record<QuestionDifficulty, number>,
  ]));
  const addQuestion = (item: AssessmentQuestionCandidate) => {
    if (busy || !loadedSelection) return;
    const bankId = item.replacementBankId ?? item.question.bankId;
    const bank = banks.find((entry) => entry.bankId === bankId);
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
    if (busy || !loadedSelection || to < 0 || to >= selected.length) return;
    const next = [...selected];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setSelected(next.map((entry, index) => ({ ...entry, orderIndex: index + 1 })));
    setDirty(true);
    onSelectionChanged();
  };
  const remove = (index: number) => {
    if (busy || !loadedSelection || selected[index]?.isCustom) return;
    setSelected((current) => current.filter((_, itemIndex) => itemIndex !== index)
      .map((item, itemIndex) => ({ ...item, orderIndex: itemIndex + 1 })));
    setDirty(true);
    onSelectionChanged();
  };
  const back = async () => {
    if (busy) return;
    if (dirty) {
      if (selectionModeUnknown) {
        toast.error("The assessment response is missing its storage mode. Update the assessment backend and reload before saving.");
        return;
      }
      if (legacyNeedsReview && !requiredSelectionReviewed) {
        toast.error("Review and confirm which questions are required before saving this older draft.");
        return;
      }
      setBackPending(true);
      try {
        const items = await assessmentApi.saveSelectedQuestions(assessment.id, selectionPayload());
        await acceptSavedSelection(items);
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
  const busy = saveMutation.isPending || createCustomMutation.isPending || backPending;
  const customDisabledReason = busy ? "Wait for the current operation to finish."
    : !loadedSelection ? "Load the saved question selection first."
      : selectionModeUnknown ? configurationQuery.isFetching ? "Checking the assessment configuration…"
        : "The backend response is missing questionSelectionMode. Restart the updated assessment backend and reload."
        : legacyNeedsReview ? "Review and save the older required question list before adding custom questions."
          : !banks.length ? "Configure a question bank first."
            : selected.length >= (assessment.questionCount ?? 0) ? "The configured question quota is full." : undefined;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Choose assessment questions</h2>
          <p className="text-sm text-muted-foreground">Add questions that must appear in the assessment. Publish locks this configuration. The exam question set is generated separately. Answers are visible to assessment authors.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={back} disabled={busy}>
            <ArrowLeft className="h-4 w-4" /> Edit configuration
          </Button>
        </div>
      </div>

      {legacyNeedsReview && <div className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
        <p>This draft comes from an older question selection flow. Its list may include automatically selected bank questions. Review the list and remove bank questions that should not be required. Saved custom questions remain required.</p>
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={requiredSelectionReviewed} disabled={busy || !loadedSelection}
            onChange={(event) => setRequiredSelectionReviewed(event.target.checked)} className="mt-1" />
          I reviewed this list and want these questions to be required.
        </label>
        <p>Save the reviewed selection before publishing or adding custom questions.</p>
      </div>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(330px,0.85fr)]">
        <Card className="flex h-[75dvh] min-h-0 min-w-0 flex-col overflow-hidden">
          <CardHeader className="shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Question library</CardTitle>
              <Button type="button" size="sm" variant="outline" disabled={Boolean(customDisabledReason)}
                aria-describedby={customDisabledReason ? "custom-question-disabled-reason" : undefined}
                onClick={() => setCustomQuestionOpen(true)}>
                <Plus className="h-4 w-4" /> Add custom question
              </Button>
            </div>
            <CardDescription>Active questions from the banks configured in the previous step.</CardDescription>
            {customDisabledReason && <p id="custom-question-disabled-reason" role="status" className="text-xs text-muted-foreground">{customDisabledReason}</p>}
            {selectionModeUnknown && !configurationQuery.isFetching && <Button type="button" size="sm" variant="outline"
              className="w-fit" onClick={() => configurationQuery.refetch()}>Reload assessment</Button>}
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
            <div className="grid shrink-0 gap-2 sm:grid-cols-3">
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
            <form onSubmit={searchQuestions} className="flex shrink-0 gap-2">
              <Input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search question content..." aria-label="Search questions" />
              <Button type="submit" variant="outline"><Search className="h-4 w-4" /> Search</Button>
            </form>
            <div role="region" aria-label="Question library list" tabIndex={0}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-2 [scrollbar-width:thin]">
            {candidatesQuery.isLoading ? <p className="text-sm text-muted-foreground">Loading questions...</p>
              : candidatesQuery.isError ? <div className="space-y-2 text-sm text-destructive"><p>{getAssessmentErrorMessage(candidatesQuery.error, "Unable to load questions.")}</p><Button type="button" variant="outline" onClick={() => candidatesQuery.refetch()}>Retry</Button></div>
                : !candidatesQuery.data?.content.length ? <p className="text-sm text-muted-foreground">No matching questions in this bank.</p>
                  : <div className="space-y-3">{candidatesQuery.data.content.map((item) => (
                    <div key={item.questionId} draggable={!busy && loadedSelection} onDragStart={() => setDraggedQuestion(item)} onDragEnd={() => setDraggedQuestion(null)} className="rounded-lg border p-3">
                      <QuestionPreview item={item} />
                      <Button type="button" size="sm" variant="outline" className="mt-3" disabled={busy || !loadedSelection || selected.some((entry) => entry.questionId === item.questionId)} onClick={() => addQuestion(item)}><Plus className="h-4 w-4" /> Add to assessment</Button>
                    </div>
                  ))}</div>}
            </div>
            <div className="flex shrink-0 items-center justify-between text-sm text-muted-foreground">
              <span>Page {page + 1} of {Math.max(1, candidatesQuery.data?.totalPages ?? 1)}</span>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
                <Button type="button" variant="outline" size="sm" disabled={page + 1 >= (candidatesQuery.data?.totalPages ?? 0)} onClick={() => setPage(page + 1)}>Next</Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="flex h-[75dvh] min-h-0 min-w-0 flex-col overflow-hidden">
          <CardHeader className="shrink-0">
            <CardTitle>Selected questions: {selected.length}/{assessment.questionCount ?? 0}</CardTitle>
            <CardDescription>Bank questions and custom questions added below are required. Custom questions consume the matching bank and difficulty quota without increasing the configured total.</CardDescription>
          </CardHeader>
          <CardContent role="region" aria-label="Selected questions list" tabIndex={0}
            className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pr-2 [scrollbar-width:thin]"
            onDragOver={(event) => event.preventDefault()} onDrop={dropQuestion}>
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
                        <span className="text-xs font-semibold text-muted-foreground">
                          Question {index + 1} · {item.isCustom ? "Custom" : "Required bank question"}
                          {` · Quota: ${banks.find((bank) => bank.bankId === (item.replacementBankId ?? item.question.bankId))?.bankName ?? "Bank unavailable"}`}
                        </span>
                        <div className="flex gap-1">
                          <Button type="button" size="icon" variant="ghost" aria-label="Move up" disabled={busy || index === 0} onClick={() => reorder(index, index - 1)}><ArrowUp className="h-4 w-4" /></Button>
                          <Button type="button" size="icon" variant="ghost" aria-label="Move down" disabled={busy || index === selected.length - 1} onClick={() => reorder(index, index + 1)}><ArrowDown className="h-4 w-4" /></Button>
                          <Button type="button" size="icon" variant="ghost" aria-label="Remove question" title={item.isCustom ? "Custom question removal is not available yet" : "Remove question"} disabled={busy || item.isCustom} onClick={() => remove(index)}><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </div>
                      <QuestionPreview item={item} />
                    </div>
                  ))}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm text-muted-foreground">{selectedWithinQuota ? "The combined selection fits the bank and difficulty quotas. Custom questions are saved immediately; save to keep manual selections and ordering." : "The selection does not fit the configured bank, type or difficulty quotas."}{dirty ? " Unsaved changes." : loadedSelection ? " Selection saved." : ""}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={back}><ArrowLeft className="h-4 w-4" /> Back</Button>
          <Button type="button" variant="outline" disabled={busy || selectionModeUnknown || !loadedSelection || (!dirty && !legacyNeedsReview) || !selectedWithinQuota || (legacyNeedsReview && !requiredSelectionReviewed)} onClick={() => saveMutation.mutate(false)}><Save className="h-4 w-4" /> Save selection</Button>
          <Button type="button" disabled={busy || selectionModeUnknown || !loadedSelection || !selectedWithinQuota || (legacyNeedsReview && !requiredSelectionReviewed)} onClick={() => dirty || legacyNeedsReview ? saveMutation.mutate(true) : onNext()}>Next: Policy <ArrowRight className="h-4 w-4" /></Button>
        </div>
      </div>

      <AssessmentCustomQuestionDialog
        open={customQuestionOpen}
        onOpenChange={setCustomQuestionOpen}
        contentTypes={assessment.contentTypes?.length ? assessment.contentTypes : [assessment.type as AssessmentContentType]}
        banks={banks}
        bankTypes={bankTypes}
        remainingQuota={remainingQuota}
        bankTypesLoading={bankTypesQuery.isLoading}
        bankTypesError={bankTypesQuery.isError}
        onRetryBankTypes={() => { void bankTypesQuery.refetch(); }}
        onCreate={(payload) => createCustomMutation.mutateAsync({ payload }).then(() => undefined)}
      />
    </div>
  );
}
