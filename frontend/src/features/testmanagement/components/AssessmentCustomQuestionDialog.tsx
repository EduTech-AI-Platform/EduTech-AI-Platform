import { hasPendingQuestionMediaUploads } from "@/features/testmanagement/api/questionMedia.api";
import { useEffect, useState, type FormEvent } from "react";
import { QUESTION_LIMITS } from "@/features/testmanagement/utils/questionLimits";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { AssessmentBankDTO, AssessmentContentType, AssessmentCustomQuestionRequest } from "@/features/testmanagement/types/assessment";
import type { CodingLanguage, CodingQuestionConfigDTO, EssaySubmissionMode, QuestionDifficulty, QuestionOptionDTO, QuestionType, QuizType } from "@/features/testmanagement/types/question_catalog";
import { QuestionContentEditor } from "@/features/testmanagement/components/QuestionContentEditor";
import { QuestionExplanationField } from "@/features/testmanagement/components/QuestionExplanationField";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Textarea } from "@/shared/components/ui/textarea";

type CustomQuestionType = Extract<AssessmentContentType, "QUIZ" | "ESSAY" | "CODING">;

const emptyCoding = (): CodingQuestionConfigDTO => ({
  inputDescription: "", outputDescription: "", constraints: "", timeLimitMs: 2000,
  memoryLimitMb: 256, processLimit: 1, languages: [{ language: "JAVA", starterCode: "" }], testCases: [],
});

export function AssessmentCustomQuestionDialog({
  open,
  onOpenChange,
  contentTypes,
  banks,
  bankTypes,
  remainingQuota,
  bankTypesLoading,
  bankTypesError,
  onRetryBankTypes,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contentTypes: AssessmentContentType[];
  banks: AssessmentBankDTO[];
  bankTypes: Record<string, QuestionType>;
  remainingQuota: Record<string, Record<QuestionDifficulty, number>>;
  bankTypesLoading: boolean;
  bankTypesError: boolean;
  onRetryBankTypes: () => void;
  onCreate: (payload: AssessmentCustomQuestionRequest) => Promise<void>;
}) {
  const availableTypes = contentTypes.filter((type): type is CustomQuestionType => type === "QUIZ" || type === "ESSAY" || type === "CODING");
  const [type, setType] = useState<CustomQuestionType>(availableTypes[0] ?? "QUIZ");
  const [replacementBankId, setReplacementBankId] = useState(banks[0]?.bankId ?? "");
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>("EASY");
  const [content, setContent] = useState("");
  const [points, setPoints] = useState("1");
  const [quizType, setQuizType] = useState<QuizType>("SINGLE_CHOICE");
  const [options, setOptions] = useState<QuestionOptionDTO[]>([
    { content: "", isCorrect: true, orderIndex: 0 },
    { content: "", isCorrect: false, orderIndex: 1 },
  ]);
  const [answer, setAnswer] = useState("");
  const [explanation, setExplanation] = useState("");
  const [minWords, setMinWords] = useState("");
  const [maxWords, setMaxWords] = useState("");
  const [submissionModes, setSubmissionModes] = useState<EssaySubmissionMode[]>(["TEXT"]);
  const [allowedExtensions, setAllowedExtensions] = useState("");
  const [maxFileSizeMb, setMaxFileSizeMb] = useState("");
  const [coding, setCoding] = useState<CodingQuestionConfigDTO>(emptyCoding);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setType(availableTypes[0] ?? "QUIZ");
    setReplacementBankId(banks[0]?.bankId ?? "");
    setDifficulty("EASY");
    setContent("");
    setPoints("1");
    setQuizType("SINGLE_CHOICE");
    setOptions([{ content: "", isCorrect: true, orderIndex: 0 }, { content: "", isCorrect: false, orderIndex: 1 }]);
    setAnswer("");
    setExplanation("");
    setMinWords("");
    setMaxWords("");
    setSubmissionModes(["TEXT"]);
    setAllowedExtensions("");
    setMaxFileSizeMb("");
    setCoding(emptyCoding());
  }, [open]);

  const compatibleBanks = banks.filter((bank) => bankTypes[bank.bankId] === type);
  const allocation = compatibleBanks.find((bank) => bank.bankId === replacementBankId);
  const remaining = remainingQuota[replacementBankId]?.[difficulty] ?? 0;
  const override = difficulty === "EASY" ? allocation?.easyPoints : difficulty === "MEDIUM" ? allocation?.mediumPoints : allocation?.hardPoints;
  useEffect(() => {
    if (!open || compatibleBanks.some((bank) => bank.bankId === replacementBankId)) return;
    setReplacementBankId(compatibleBanks[0]?.bankId ?? "");
  }, [open, compatibleBanks, replacementBankId]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (hasPendingQuestionMediaUploads()) { toast.error("Finish or dismiss media uploads before saving."); return; }
    const numericPoints = Number(points);
    if (saving || !allocation || remaining < 1 || bankTypesLoading || bankTypesError) return;
    if (!Number.isFinite(numericPoints) || numericPoints < 0.25 || numericPoints > 100) {
      toast.error("Points must be between 0.25 and 100.");
      return;
    }

    const quizOptions = options.filter((option) => option.content?.trim()).map((option, index) => ({ ...option, orderIndex: index }));
    if (type === "QUIZ" && quizType !== "SHORT_ANSWER") {
      if (quizOptions.length < 2 || quizOptions.length > 10 || !quizOptions.some((option) => option.isCorrect)) {
        toast.error("Add 2 to 10 options and mark at least one correct answer.");
        return;
      }
      if ((quizType === "SINGLE_CHOICE" || quizType === "TRUE_FALSE") && quizOptions.filter((option) => option.isCorrect).length !== 1) {
        toast.error("Choose exactly one correct answer for this quiz format.");
        return;
      }
    }
    if (type === "ESSAY" && submissionModes.length === 0) {
      toast.error("Choose at least one submission mode.");
      return;
    }
    if (type === "CODING") {
      const totalCasePoints = coding.testCases.reduce((sum, testCase) => sum + Number(testCase.points || 0), 0);
      if (!coding.languages.length || !coding.testCases.some((item) => item.visibility === "SAMPLE")
        || !coding.testCases.some((item) => item.visibility === "HIDDEN") || Math.abs(totalCasePoints - numericPoints) > 0.001) {
        toast.error("Add a language, sample and hidden test cases; their points must equal question points.");
        return;
      }
    }

    const payload: AssessmentCustomQuestionRequest = {
      type,
      replacementBankId,
      difficulty,
      content: content.trim(),
      points: numericPoints,
      explanation: explanation || undefined,
      quizType: type === "QUIZ" ? quizType : undefined,
      options: type === "QUIZ" && quizType !== "SHORT_ANSWER" ? quizOptions : [],
      answer: type === "QUIZ" && quizType === "SHORT_ANSWER" ? answer : undefined,
      minWords: type === "ESSAY" && minWords ? Number(minWords) : undefined,
      maxWords: type === "ESSAY" && maxWords ? Number(maxWords) : undefined,
      essayConfig: type === "ESSAY" ? {
        allowedSubmissionModes: submissionModes,
        allowedFileExtensions: submissionModes.includes("FILE") ? allowedExtensions.split(",").map((item) => item.trim().replace(/^\./, "")).filter(Boolean) : [],
        maxFileSizeBytes: submissionModes.includes("FILE") && maxFileSizeMb ? Math.round(Number(maxFileSizeMb) * 1024 * 1024) : undefined,
      } : undefined,
      codingConfig: type === "CODING" ? coding : undefined,
    };

    setSaving(true);
    try {
      await onCreate(payload);
    } catch {
      // The picker reports the API error; keep the form open for correction.
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!saving) onOpenChange(value); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Add custom question</DialogTitle>
          <DialogDescription>This question belongs to this assessment. Select the bank quota it replaces; the question is not added to that bank.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          {bankTypesLoading && <p className="text-sm text-muted-foreground sm:col-span-2">Loading bank types…</p>}
          {bankTypesError && <div className="sm:col-span-2"><p role="alert">Unable to load bank types.</p><Button type="button" variant="outline" onClick={onRetryBankTypes}>Retry</Button></div>}
          {!bankTypesLoading && !bankTypesError && compatibleBanks.length === 0 && <p className="text-sm text-muted-foreground sm:col-span-2">No configured bank supports this question type.</p>}
          <p className="text-sm text-muted-foreground sm:col-span-2">
            Remaining {difficulty} slots: {remaining}. Bank weight: {allocation?.weightPercent ?? "—"}%.
            {override != null ? ` Assessment points: ${override} per question (bank override). Original points below are saved separately.` : " Assessment uses this custom question's original points when no bank override is configured."}
          </p>
          <div className="grid gap-2"><Label htmlFor="custom-question-type">Question type</Label><Select value={type} onValueChange={(value) => setType(value as CustomQuestionType)}><SelectTrigger id="custom-question-type"><SelectValue /></SelectTrigger><SelectContent>{availableTypes.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent></Select></div>
          <div className="grid gap-2"><Label htmlFor="custom-question-bank">Replace quota from bank</Label><Select value={replacementBankId} onValueChange={setReplacementBankId}><SelectTrigger id="custom-question-bank"><SelectValue /></SelectTrigger><SelectContent>{compatibleBanks.map((bank) => <SelectItem key={bank.bankId} value={bank.bankId}>{bank.bankName}</SelectItem>)}</SelectContent></Select></div>
          <div className="grid gap-2"><Label htmlFor="custom-question-difficulty">Difficulty</Label><Select value={difficulty} onValueChange={(value) => setDifficulty(value as QuestionDifficulty)}><SelectTrigger id="custom-question-difficulty"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="EASY">Easy</SelectItem><SelectItem value="MEDIUM">Medium</SelectItem><SelectItem value="HARD">Hard</SelectItem></SelectContent></Select></div>
          <div className="grid gap-2"><Label htmlFor="custom-question-points">Original points</Label><Input id="custom-question-points" type="number" min="0.25" max="100" step="0.01" required value={points} onChange={(event) => setPoints(event.target.value)} /></div>
          <div className="grid gap-2 sm:col-span-2"><Label>Question content</Label><QuestionContentEditor id="custom-question-content" value={content} onChange={setContent} maxLength={10000} placeholder="Write the question" rows={5} /></div>

          {type === "QUIZ" && <>
            <div className="grid gap-2"><Label htmlFor="custom-question-quiz-type">Quiz format</Label><Select value={quizType} onValueChange={(value) => {
              setQuizType(value as QuizType);
              if (value === "TRUE_FALSE") setOptions([{ content: "True", isCorrect: true, orderIndex: 0 }, { content: "False", isCorrect: false, orderIndex: 1 }]);
            }}><SelectTrigger id="custom-question-quiz-type"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="SINGLE_CHOICE">Single choice</SelectItem><SelectItem value="MULTIPLE_CHOICE">Multiple choice</SelectItem><SelectItem value="TRUE_FALSE">True / false</SelectItem><SelectItem value="SHORT_ANSWER">Short answer</SelectItem></SelectContent></Select></div>
            {quizType === "SHORT_ANSWER" ? <div className="grid gap-2"><Label htmlFor="custom-question-answer">Expected answer</Label><Textarea id="custom-question-answer" maxLength={QUESTION_LIMITS.expectedAnswer} value={answer} onChange={(event) => setAnswer(event.target.value)} /></div> : <div className="grid gap-3 sm:col-span-2"><div className="flex items-center justify-between"><Label>Options</Label><Button type="button" size="sm" variant="outline" disabled={quizType === "TRUE_FALSE" || options.length >= 10} onClick={() => setOptions((current) => [...current, { content: "", isCorrect: false, orderIndex: current.length }])}><Plus className="h-4 w-4" /> Add option</Button></div>{options.map((option, index) => <div key={index} className="grid gap-2 rounded-md border p-3 sm:grid-cols-[1fr_auto_auto] sm:items-center"><QuestionContentEditor id={`custom-option-${index}`} maxLength={QUESTION_LIMITS.optionContent} value={option.content ?? ""} onChange={(content) => setOptions((current) => current.map((entry, optionIndex) => optionIndex === index ? { ...entry, content } : entry))} placeholder={`Option ${index + 1}`} rows={2} toolbarMode="uploadOnly" /><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(option.isCorrect)} onChange={(event) => setOptions((current) => current.map((entry, optionIndex) => ({ ...entry, isCorrect: optionIndex === index ? event.target.checked : quizType === "MULTIPLE_CHOICE" ? entry.isCorrect : false })))} /> Correct</label><Button type="button" size="icon" variant="ghost" aria-label={`Remove option ${index + 1}`} disabled={quizType === "TRUE_FALSE" || options.length <= 2} onClick={() => setOptions((current) => current.filter((_, optionIndex) => optionIndex !== index))}><Trash2 className="h-4 w-4" /></Button></div>)}</div>}
          </>}

          {type === "ESSAY" && <>
            <div className="grid gap-2 sm:col-span-2"><Label>Submission modes</Label><div className="flex gap-4">{(["TEXT", "FILE", "URL"] as EssaySubmissionMode[]).map((mode) => <label key={mode} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={submissionModes.includes(mode)} onChange={(event) => setSubmissionModes((current) => event.target.checked ? [...current, mode] : current.filter((item) => item !== mode))} />{mode}</label>)}</div></div>
            <div className="grid gap-2"><Label htmlFor="custom-min-words">Minimum words</Label><Input id="custom-min-words" type="number" min="0" value={minWords} onChange={(event) => setMinWords(event.target.value)} /></div><div className="grid gap-2"><Label htmlFor="custom-max-words">Maximum words</Label><Input id="custom-max-words" type="number" min="0" value={maxWords} onChange={(event) => setMaxWords(event.target.value)} /></div>
            {submissionModes.includes("FILE") && <><div className="grid gap-2"><Label htmlFor="custom-file-extensions">Allowed extensions</Label><Input id="custom-file-extensions" value={allowedExtensions} onChange={(event) => setAllowedExtensions(event.target.value)} placeholder="pdf, docx" /></div><div className="grid gap-2"><Label htmlFor="custom-file-size">Max file size (MB)</Label><Input id="custom-file-size" type="number" min="0.001" max="50" step="0.1" value={maxFileSizeMb} onChange={(event) => setMaxFileSizeMb(event.target.value)} /></div></>}
          </>}

          {type === "CODING" && <>
            <div className="grid gap-2 sm:col-span-2"><Label htmlFor="custom-coding-input">Input description</Label><Textarea id="custom-coding-input" maxLength={QUESTION_LIMITS.codingDescription} value={coding.inputDescription} onChange={(event) => setCoding((current) => ({ ...current, inputDescription: event.target.value }))} /></div>
            <div className="grid gap-2 sm:col-span-2"><Label htmlFor="custom-coding-output">Output description</Label><Textarea id="custom-coding-output" maxLength={QUESTION_LIMITS.codingDescription} value={coding.outputDescription} onChange={(event) => setCoding((current) => ({ ...current, outputDescription: event.target.value }))} /></div>
            <div className="grid gap-2 sm:col-span-2"><Label htmlFor="custom-coding-constraints">Constraints</Label><Textarea id="custom-coding-constraints" maxLength={QUESTION_LIMITS.codingDescription} value={coding.constraints} onChange={(event) => setCoding((current) => ({ ...current, constraints: event.target.value }))} /></div>
            <div className="grid gap-2"><Label htmlFor="custom-coding-language">Language</Label><Select value={coding.languages[0]?.language ?? "JAVA"} onValueChange={(value) => setCoding((current) => ({ ...current, languages: [{ language: value as CodingLanguage, starterCode: current.languages[0]?.starterCode ?? "" }] }))}><SelectTrigger id="custom-coding-language"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="JAVA">Java</SelectItem><SelectItem value="CPP">C++</SelectItem><SelectItem value="PYTHON">Python</SelectItem></SelectContent></Select></div>
            <div className="grid gap-2"><Label htmlFor="custom-coding-time">Time limit (ms)</Label><Input id="custom-coding-time" type="number" min="100" max="30000" value={coding.timeLimitMs} onChange={(event) => setCoding((current) => ({ ...current, timeLimitMs: Number(event.target.value) }))} /></div>
            <div className="grid gap-2 sm:col-span-2"><Label htmlFor="custom-starter-code">Starter code</Label><Textarea id="custom-starter-code" maxLength={QUESTION_LIMITS.starterCode} rows={5} className="font-mono" value={coding.languages[0]?.starterCode ?? ""} onChange={(event) => setCoding((current) => ({ ...current, languages: [{ language: current.languages[0]?.language ?? "JAVA", starterCode: event.target.value }] }))} /></div>
            <div className="grid gap-2"><Label htmlFor="custom-memory">Memory (MB)</Label><Input id="custom-memory" type="number" min="16" max="2048" value={coding.memoryLimitMb} onChange={(event) => setCoding((current) => ({ ...current, memoryLimitMb: Number(event.target.value) }))} /></div>
            <div className="grid gap-2 sm:col-span-2"><Label>Test cases</Label>{coding.testCases.map((testCase, index) => <div key={index} className="grid gap-2 rounded-md border p-3 sm:grid-cols-2"><Select value={testCase.visibility} onValueChange={(value) => setCoding((current) => ({ ...current, testCases: current.testCases.map((item, itemIndex) => itemIndex === index ? { ...item, visibility: value as CodingQuestionConfigDTO["testCases"][number]["visibility"] } : item) }))}><SelectTrigger aria-label={`Test case ${index + 1} visibility`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="SAMPLE">Sample</SelectItem><SelectItem value="HIDDEN">Hidden</SelectItem></SelectContent></Select><Input aria-label={`Test case ${index + 1} points`} type="number" min="0" step="0.01" value={testCase.points} onChange={(event) => setCoding((current) => ({ ...current, testCases: current.testCases.map((item, itemIndex) => itemIndex === index ? { ...item, points: Number(event.target.value) } : item) }))} /><Textarea aria-label={`Test case ${index + 1} input`} maxLength={QUESTION_LIMITS.testCaseText} placeholder="Input" value={testCase.input} onChange={(event) => setCoding((current) => ({ ...current, testCases: current.testCases.map((item, itemIndex) => itemIndex === index ? { ...item, input: event.target.value } : item) }))} /><Textarea aria-label={`Test case ${index + 1} expected output`} maxLength={QUESTION_LIMITS.testCaseText} placeholder="Expected output" value={testCase.expectedOutput} onChange={(event) => setCoding((current) => ({ ...current, testCases: current.testCases.map((item, itemIndex) => itemIndex === index ? { ...item, expectedOutput: event.target.value } : item) }))} /><Button type="button" size="sm" variant="ghost" onClick={() => setCoding((current) => ({ ...current, testCases: current.testCases.filter((_, itemIndex) => itemIndex !== index) }))}><Trash2 className="h-4 w-4" /> Remove</Button></div>)}<Button type="button" variant="outline" onClick={() => setCoding((current) => ({ ...current, testCases: [...current.testCases, { visibility: "SAMPLE", input: "", expectedOutput: "", points: 0, orderIndex: current.testCases.length }] }))}><Plus className="h-4 w-4" /> Add test case</Button></div>
          </>}

          {type === "QUIZ" ? <div className="sm:col-span-2"><QuestionExplanationField key={open ? "open" : "closed"} id="custom-explanation" maxLength={QUESTION_LIMITS.explanation} value={explanation} onChange={setExplanation} /></div> : <div className="grid gap-2 sm:col-span-2"><Label htmlFor="custom-explanation">Explanation</Label><QuestionContentEditor id="custom-explanation" maxLength={QUESTION_LIMITS.explanation} value={explanation} onChange={setExplanation} placeholder="Explanation" rows={3} /></div>}
          <DialogFooter className="sm:col-span-2"><Button type="button" variant="outline" disabled={saving} onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={saving || !content.trim() || !allocation || remaining < 1 || bankTypesLoading || bankTypesError}>{saving ? "Addingâ€¦" : "Add required question"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
