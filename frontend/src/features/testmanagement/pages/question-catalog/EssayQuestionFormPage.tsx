import { hasPendingQuestionMediaUploads } from "@/features/testmanagement/api/questionMedia.api";
import { QuestionContentEditor } from "@/features/testmanagement/components/QuestionContentEditor";
import { useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save } from "lucide-react";
import { toast } from "sonner";
import { questionApi, questionBankApi } from "@/features/testmanagement/api";
import type { EssaySubmissionMode, QuestionDTO, QuestionDifficulty, RubricCriterionDTO } from "@/features/testmanagement/types";
import { EssayRubricEditor } from "@/features/testmanagement/components/EssayRubricEditor";
import { mapLevelsToApi } from "@/features/testmanagement/api/rubric_http.api";
import { describeLevelFieldError, mapLevelsFromApi } from "@/features/testmanagement/utils/rubric_levels";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";

const initialCriteria: RubricCriterionDTO[] = [
  { displayOrder: 1, name: "Content accuracy", description: "", maxScore: 5 },
  { displayOrder: 2, name: "Organization and clarity", description: "", maxScore: 5 },
];

function normalizeDifficulty(value?: string): QuestionDifficulty {
  return value === "EASY" || value === "HARD" ? value : "MEDIUM";
}

export default function EssayQuestionFormPage() {
  const { bankId = "", questionId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [content, setContent] = useState("");
  const [explanation, setExplanation] = useState("");
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>("MEDIUM");
  const [minWords, setMinWords] = useState(0);
  const [maxWords, setMaxWords] = useState(1000);
  const [submissionModes, setSubmissionModes] = useState<EssaySubmissionMode[]>(["TEXT"]);
  const [allowedExtensions, setAllowedExtensions] = useState("");
  const [maxFileSizeMb, setMaxFileSizeMb] = useState("10");
  const [rubricTitle, setRubricTitle] = useState("");
  const [criteria, setCriteria] = useState<RubricCriterionDTO[]>(initialCriteria);
  const bankQuery = useQuery({ queryKey: ["questionBank", bankId], queryFn: () => questionBankApi.getById(bankId), enabled: Boolean(bankId) });
  const questionQuery = useQuery({ queryKey: ["question", questionId], queryFn: () => questionApi.getById(questionId!), enabled: Boolean(questionId) });

  // Nạp dữ liệu câu hỏi vào form ngay khi render (thay vì trong effect) mỗi khi query trả về bản mới.
  const [loadedQuestion, setLoadedQuestion] = useState<QuestionDTO>();
  const question = questionQuery.data;
  if (question && question !== loadedQuestion) {
    setLoadedQuestion(question);
    setContent(question.content ?? "");
    setExplanation(question.explanation ?? "");
    setDifficulty(normalizeDifficulty(question.difficulty));
    setMinWords(question.minWords ?? 0);
    setMaxWords(question.maxWords ?? 1000);
    const essayConfig = question.essayConfig ?? { allowedSubmissionModes: ["TEXT"] as EssaySubmissionMode[] };
    setSubmissionModes(essayConfig.allowedSubmissionModes?.length ? essayConfig.allowedSubmissionModes : ["TEXT"]);
    setAllowedExtensions((essayConfig.allowedFileExtensions ?? []).join(", "));
    setMaxFileSizeMb(String((essayConfig.maxFileSizeBytes ?? 10 * 1024 * 1024) / (1024 * 1024)));
    setRubricTitle(question.rubricTitle ?? "");
    setCriteria(question.rubricCriteria?.length ? question.rubricCriteria : initialCriteria);
  }

  const mutation = useMutation({
    mutationFn: async () => {
      if (bankQuery.data?.questionType !== "ESSAY") throw new Error("Choose an Essay Question Bank.");
      if (questionId && (!questionQuery.data || questionQuery.data.type !== "ESSAY" || String(questionQuery.data.bankId) !== bankId)) throw new Error("This essay question does not belong to the selected bank.");
      if (!content.trim()) throw new Error("Enter the question content.");
      if (!rubricTitle.trim()) throw new Error("Enter a rubric name.");
      if (minWords < 0 || maxWords < 1 || minWords > maxWords) throw new Error("Enter a valid minimum and maximum word count.");
      if (submissionModes.length === 0) throw new Error("Choose at least one submission method.");
      if (submissionModes.includes("FILE") && (!Number.isFinite(Number(maxFileSizeMb)) || Number(maxFileSizeMb) <= 0 || Number(maxFileSizeMb) > 50)) throw new Error("Maximum file size must be greater than 0 and no more than 50 MB.");
      const total = criteria.reduce((sum, item) => sum + (Number.isFinite(item.maxScore) ? item.maxScore : 0), 0);
      if (!criteria.length || criteria.some((item) => !item.name.trim() || !Number.isFinite(item.maxScore) || item.maxScore <= 0) || Math.round(total * 100) !== 1000) throw new Error("Rubric criteria must have names and total exactly 10 points.");
      const payload: QuestionDTO = {
        bankId,
        type: "ESSAY",
        content: content.trim(),
        explanation,
        contentFormat: "MARKDOWN",
        difficulty: normalizeDifficulty(difficulty),
        points: questionQuery.data?.points ?? 10,
        minWords,
        maxWords,
        essayConfig: {
          allowedSubmissionModes: submissionModes,
          allowedFileExtensions: submissionModes.includes("FILE") ? allowedExtensions.split(",").map((extension) => extension.trim().replace(/^\./, "")).filter(Boolean) : [],
          maxFileSizeBytes: submissionModes.includes("FILE") ? Math.round(Number(maxFileSizeMb) * 1024 * 1024) : undefined,
        },
        rubricTitle: rubricTitle.trim(),
        rubricDescription: questionQuery.data?.rubricDescription ?? "",
        rubricId: questionQuery.data?.rubricId,
        // Form này không sửa mức đánh giá; gửi lại nguyên vẹn để version mới không làm mất mức.
        rubricCriteria: criteria.map((item, index) => ({ displayOrder: index + 1, name: item.name.trim(), description: item.description?.trim() ?? "", maxScore: item.maxScore, levels: mapLevelsToApi(mapLevelsFromApi(item.levels)) })),
        expectedUpdatedAt: questionQuery.data?.updatedAt,
      };
      return questionId ? questionApi.update(questionId, payload) : questionApi.create(payload);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["questions"] }),
        queryClient.invalidateQueries({ queryKey: ["questionBanks"] }),
        questionId ? queryClient.invalidateQueries({ queryKey: ["question", questionId] }) : Promise.resolve(),
      ]);
      toast.success(questionId ? "Essay question updated." : "Essay question created.");
      navigate(`/essay-question-banks/${bankId}`);
    },
    onError: (error: unknown) => {
      const responseData = (error as { response?: { data?: { message?: string; errors?: unknown; fieldErrors?: unknown } } })?.response?.data;
      const details = responseData?.fieldErrors ?? responseData?.errors;
      const detailText = details && typeof details === "object"
        ? Object.entries(details as Record<string, unknown>).map(([field, messages]) => { const list = Array.isArray(messages) ? messages.map(String) : [String(messages)]; const hints = list.map(message => describeLevelFieldError(field, message)); return hints.every(Boolean) ? hints.join(" ") : `${field}: ${list.join(", ")}`; }).join("; ")
        : typeof details === "string" ? details : "";
      toast.error([responseData?.message, detailText].filter(Boolean).join(" — ") || (error instanceof Error ? error.message : "Unable to save the essay question."));
    },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); if (hasPendingQuestionMediaUploads()) { toast.error("Finish or dismiss media uploads before saving."); return; } mutation.mutate(); };
  const toggleSubmissionMode = (mode: EssaySubmissionMode) => {
    setSubmissionModes((current) => current.includes(mode) ? current.filter((item) => item !== mode) : [...current, mode]);
  };
  const back = () => navigate(`/essay-question-banks/${bankId}`);
  const loading = bankQuery.isLoading || (Boolean(questionId) && questionQuery.isLoading);
  const valid = bankQuery.data?.questionType === "ESSAY" && (!questionId || (questionQuery.data?.type === "ESSAY" && String(questionQuery.data.bankId) === bankId));

  return <MainLayout pathName={{ "question-banks": "Question Banks", questions: bankQuery.data?.name ?? "Question Bank", create: questionId ? "Edit Essay Question" : "Create Essay Question" }}>
    <div className="mx-auto max-w-6xl space-y-6 py-6">
      <Button type="button" variant="ghost" className="-ml-3" onClick={back}><ArrowLeft className="mr-2 size-4" />Back</Button>
      <header><p className="text-xs font-semibold uppercase tracking-wider text-blue-800">{bankQuery.data?.name ?? "Question Bank"} / {questionId ? "Edit question" : "Create question"}</p><h1 className="mt-2 text-3xl font-bold">{questionId ? "Edit essay question" : "Create essay question"}</h1><p className="mt-2 text-sm text-muted-foreground">Write the prompt and rubric together. The rubric is saved with this question.</p></header>
      {loading ? <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">Loading essay question…</CardContent></Card> : !valid ? <Card><CardContent className="space-y-4 p-6"><p role="alert" className="text-sm text-destructive">Essay Question Bank or question could not be found.</p><Button type="button" variant="outline" onClick={() => navigate("/question-banks")}>Return to question banks</Button></CardContent></Card> : <form onSubmit={submit} className="space-y-6">
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <Card><CardContent className="space-y-5 p-6"><h2 className="text-lg font-semibold">Question details</h2><div className="grid gap-2"><Label htmlFor="essay-question-content">Question content *</Label><QuestionContentEditor id="essay-question-content" questionId={questionId} maxLength={10000} rows={9} value={content} onChange={setContent} placeholder="Write the essay prompt…" /></div><div className="grid gap-2"><Label htmlFor="essay-explanation">Explanation</Label><QuestionContentEditor id="essay-explanation" questionId={questionId} maxLength={10000} rows={3} value={explanation} onChange={setExplanation} placeholder="Explain the answer" /></div><div className="grid gap-4 sm:grid-cols-3"><div className="grid gap-2"><Label>Difficulty</Label><Select value={difficulty} onValueChange={(value) => setDifficulty(value as QuestionDifficulty)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="EASY">Easy</SelectItem><SelectItem value="MEDIUM">Medium</SelectItem><SelectItem value="HARD">Hard</SelectItem></SelectContent></Select></div><div className="grid gap-2"><Label htmlFor="essay-min-words">Minimum words</Label><Input id="essay-min-words" type="number" min="0" value={minWords} onChange={(event) => setMinWords(Number(event.target.value))} /></div><div className="grid gap-2"><Label htmlFor="essay-max-words">Maximum words</Label><Input id="essay-max-words" type="number" min="1" value={maxWords} onChange={(event) => setMaxWords(Number(event.target.value))} /></div></div>
            <section className="space-y-4 rounded-lg border bg-muted/20 p-4" aria-labelledby="essay-submission-title"><div><h3 id="essay-submission-title" className="font-medium">Submission settings</h3><p className="mt-1 text-sm text-muted-foreground">Choose how learners can submit their response.</p></div><fieldset className="space-y-2"><legend className="text-sm font-medium">Allowed submission methods *</legend><div className="flex flex-wrap gap-x-5 gap-y-2">{([ ["TEXT", "Text"], ["FILE", "File"], ["URL", "URL"] ] as const).map(([mode, label]) => <label key={mode} className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={submissionModes.includes(mode)} onChange={() => toggleSubmissionMode(mode)} />{label}</label>)}</div></fieldset>{submissionModes.includes("FILE") && <div className="grid items-start gap-4 sm:grid-cols-2"><div className="grid content-start gap-2"><Label htmlFor="essay-file-extensions">Allowed file extensions</Label><Input id="essay-file-extensions" value={allowedExtensions} onChange={(event) => setAllowedExtensions(event.target.value)} placeholder="pdf, docx" /><p className="text-xs text-muted-foreground">Separate extensions with commas.</p></div><div className="grid content-start gap-2"><Label htmlFor="essay-max-file-size">Maximum file size (MB)</Label><Input id="essay-max-file-size" type="number" min="0.1" max="50" step="0.1" value={maxFileSizeMb} onChange={(event) => setMaxFileSizeMb(event.target.value)} /></div></div>}</section>
          </CardContent></Card>
          <EssayRubricEditor questionContent={content} title={rubricTitle} criteria={criteria} showIncomplete={mutation.isError} onChange={(update) => { setRubricTitle(update.rubricTitle); setCriteria(update.rubricCriteria); }} />
        </div>
        <div className="sticky bottom-0 z-20 flex w-full justify-end gap-2 rounded-xl border bg-background/95 p-3 shadow-lg backdrop-blur"><Button type="button" variant="outline" onClick={back}>Cancel</Button><Button type="submit" disabled={mutation.isPending}><Save className="mr-2 size-4" />{mutation.isPending ? "Saving…" : questionId ? "Save changes" : "Create question"}</Button></div>
      </form>}
    </div>
  </MainLayout>;
}
