import { hasPendingQuestionMediaUploads } from "@/features/testmanagement/api/questionMedia.api";
import { useEffect, useState, type FormEvent } from "react";
import { QUESTION_LIMITS } from "@/features/testmanagement/utils/questionLimits";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { questionApi } from "@/features/testmanagement/api/question_catalog.api";
import type {
  CodingLanguage,
  CodingQuestionConfigDTO,
  CodingTestCaseDTO,
  EssayQuestionConfigDTO,
  EssaySubmissionMode,
  QuestionDTO,
  QuestionDifficulty,
  QuestionOptionDTO,
  QuizType,
} from "@/features/testmanagement/types/question_catalog";
import { QuestionContentEditor } from "@/features/testmanagement/components/QuestionContentEditor";
import { QuestionExplanationField } from "@/features/testmanagement/components/QuestionExplanationField";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Textarea } from "@/shared/components/ui/textarea";

interface AssessmentBankQuestionEditDialogProps {
  question: QuestionDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (question: QuestionDTO) => void | Promise<void>;
}

const essayModes: EssaySubmissionMode[] = ["TEXT", "FILE", "URL"];
const codingLanguages: CodingLanguage[] = ["JAVA", "CPP", "PYTHON"];

const emptyCodingConfig = (): CodingQuestionConfigDTO => ({
  inputDescription: "",
  outputDescription: "",
  constraints: "",
  timeLimitMs: 2000,
  memoryLimitMb: 256,
  networkAccessAllowed: false,
  fileSystemAccessAllowed: false,
  processLimit: 1,
  languages: [],
  testCases: [],
});

export function AssessmentBankQuestionEditDialog({ question, open, onOpenChange, onSaved }: AssessmentBankQuestionEditDialogProps) {
  const [content, setContent] = useState("");
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>("EASY");
  const [points, setPoints] = useState("1");
  const [quizType, setQuizType] = useState<QuizType>("SINGLE_CHOICE");
  const [explanation, setExplanation] = useState("");
  const [answer, setAnswer] = useState("");
  const [estimatedDurationSeconds, setEstimatedDurationSeconds] = useState("");
  const [minWords, setMinWords] = useState("");
  const [maxWords, setMaxWords] = useState("");
  const [rubricId, setRubricId] = useState("");
  const [options, setOptions] = useState<QuestionOptionDTO[]>([]);
  const [essayModesValue, setEssayModesValue] = useState<EssaySubmissionMode[]>(["TEXT"]);
  const [allowedExtensions, setAllowedExtensions] = useState("");
  const [maxFileSizeMb, setMaxFileSizeMb] = useState("");
  const [codingConfig, setCodingConfig] = useState<CodingQuestionConfigDTO>(emptyCodingConfig);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!question || !open) return;
    setContent(question.content ?? "");
    setDifficulty(question.difficulty ?? "EASY");
    setPoints(String(question.points ?? 1));
    setQuizType(question.quizType ?? "SINGLE_CHOICE");
    setExplanation(question.explanation ?? "");
    setAnswer(question.answer ?? "");
    setEstimatedDurationSeconds(question.estimatedDurationSeconds == null ? "" : String(question.estimatedDurationSeconds));
    setMinWords(question.minWords == null ? "" : String(question.minWords));
    setMaxWords(question.maxWords == null ? "" : String(question.maxWords));
    setRubricId(question.rubricId ?? "");
    setOptions((question.options ?? []).map((option) => ({ ...option })));
    const essayConfig: EssayQuestionConfigDTO = question.essayConfig ?? { allowedSubmissionModes: ["TEXT"] };
    setEssayModesValue(essayConfig.allowedSubmissionModes ?? ["TEXT"]);
    setAllowedExtensions((essayConfig.allowedFileExtensions ?? []).join(", "));
    setMaxFileSizeMb(essayConfig.maxFileSizeBytes == null ? "" : String(essayConfig.maxFileSizeBytes / (1024 * 1024)));
    setCodingConfig({ ...emptyCodingConfig(), ...(question.codingConfig ?? {}) });
  }, [question, open]);

  const changeOption = (index: number, update: Partial<QuestionOptionDTO>) => {
    setOptions((current) => current.map((option, optionIndex) => optionIndex === index ? { ...option, ...update } : option));
  };

  const toggleEssayMode = (mode: EssaySubmissionMode, checked: boolean) => {
    setEssayModesValue((current) => checked ? [...new Set([...current, mode])] : current.filter((item) => item !== mode));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (hasPendingQuestionMediaUploads()) { toast.error("Finish or dismiss media uploads before saving."); return; }
    if (!question?.id) return;
    const numericPoints = Number(points);
    if (!Number.isFinite(numericPoints) || numericPoints < 0.25 || numericPoints > 100) {
      toast.error("Points must be between 0.25 and 100.");
      return;
    }
    if (question.type === "QUIZ" && quizType !== "SHORT_ANSWER") {
      const filledOptions = options.filter((option) => option.content?.trim());
      if (filledOptions.length < 2 || filledOptions.length > 10) {
        toast.error("Add between 2 and 10 answer options.");
        return;
      }
      if (!filledOptions.some((option) => option.isCorrect)) {
        toast.error("Mark at least one answer as correct.");
        return;
      }
    }
    if (question.type === "ESSAY" && essayModesValue.length === 0) {
      toast.error("Choose at least one submission mode.");
      return;
    }
    if (question.type === "CODING" && codingConfig.testCases.reduce((sum, testCase) => sum + Number(testCase.points || 0), 0) !== numericPoints) {
      toast.error("Test case points must add up to the question points.");
      return;
    }

    const essayConfig: EssayQuestionConfigDTO | undefined = question.type === "ESSAY" ? {
      allowedSubmissionModes: essayModesValue,
      allowedFileExtensions: essayModesValue.includes("FILE")
        ? allowedExtensions.split(",").map((extension) => extension.trim().replace(/^\./, "")).filter(Boolean)
        : [],
      maxFileSizeBytes: essayModesValue.includes("FILE") && maxFileSizeMb ? Math.round(Number(maxFileSizeMb) * 1024 * 1024) : undefined,
    } : undefined;

    const payload: QuestionDTO = {
      ...question,
      bankId: question.bankId,
      type: question.type,
      content,
      difficulty,
      points: numericPoints,
      quizType: question.type === "QUIZ" ? quizType : undefined,
      explanation,
      answer: question.type === "QUIZ" && quizType === "SHORT_ANSWER" ? answer : undefined,
      estimatedDurationSeconds: estimatedDurationSeconds ? Number(estimatedDurationSeconds) : undefined,
      minWords: question.type === "ESSAY" && minWords ? Number(minWords) : undefined,
      maxWords: question.type === "ESSAY" && maxWords ? Number(maxWords) : undefined,
      rubricId: question.type === "ESSAY" ? rubricId || undefined : undefined,
      options: question.type === "QUIZ" && quizType !== "SHORT_ANSWER" ? options.filter((option) => option.content?.trim()) : [],
      essayConfig,
      codingConfig: question.type === "CODING" ? codingConfig : undefined,
      expectedUpdatedAt: question.updatedAt,
    };

    setSaving(true);
    try {
      const [saved] = await questionApi.updateBatch([payload]);
      await onSaved(saved ?? payload);
    } catch (error) {
      const response = error as { response?: { data?: { message?: string; error?: string; errors?: Record<string, string[]> } } };
      const fields = response.response?.data?.errors;
      const details = fields ? Object.values(fields).flat().join(" ") : "";
      toast.error(details || response.response?.data?.message || response.response?.data?.error || "Unable to save this question.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Edit bank question</DialogTitle>
          <DialogDescription>Saving creates a new revision in this shared question bank. Existing in-progress attempts should keep their assigned revision.</DialogDescription>
        </DialogHeader>
        {question && (
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2 sm:col-span-2">
              <Label>Question content</Label>
              <QuestionContentEditor id={`assessment-question-${question.id}`} questionId={String(question.id)} value={content} onChange={setContent} maxLength={10000} placeholder="Write the question" rows={5} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="assessment-question-difficulty">Difficulty</Label>
              <Select value={difficulty} onValueChange={(value) => setDifficulty(value as QuestionDifficulty)}>
                <SelectTrigger id="assessment-question-difficulty"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="EASY">Easy</SelectItem><SelectItem value="MEDIUM">Medium</SelectItem><SelectItem value="HARD">Hard</SelectItem></SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="assessment-question-points">Points</Label>
              <Input id="assessment-question-points" type="number" min="0.25" max="100" step="0.01" required value={points} onChange={(event) => setPoints(event.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="assessment-question-duration">Estimated duration (seconds)</Label>
              <Input id="assessment-question-duration" type="number" min="10" max="7200" value={estimatedDurationSeconds} onChange={(event) => setEstimatedDurationSeconds(event.target.value)} />
            </div>

            {question.type === "QUIZ" && (
              <>
                <div className="grid gap-2">
                  <Label htmlFor="assessment-question-quiz-type">Quiz format</Label>
                  <Select value={quizType} onValueChange={(value) => setQuizType(value as QuizType)}>
                    <SelectTrigger id="assessment-question-quiz-type"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="SINGLE_CHOICE">Single choice</SelectItem><SelectItem value="MULTIPLE_CHOICE">Multiple choice</SelectItem><SelectItem value="TRUE_FALSE">True / false</SelectItem><SelectItem value="SHORT_ANSWER">Short answer</SelectItem></SelectContent>
                  </Select>
                </div>
                {quizType === "SHORT_ANSWER" ? (
                  <div className="grid gap-2 sm:col-span-2"><Label htmlFor="assessment-question-answer">Expected answer</Label><Textarea id="assessment-question-answer" value={answer} onChange={(event) => setAnswer(event.target.value)} maxLength={2000} /></div>
                ) : (
                  <div className="grid gap-3 sm:col-span-2">
                    <div className="flex items-center justify-between"><Label>Answer options</Label><Button type="button" size="sm" variant="outline" disabled={options.length >= 10} onClick={() => setOptions((current) => [...current, { content: "", isCorrect: false, orderIndex: current.length }])}><Plus className="h-4 w-4" /> Add option</Button></div>
                    {options.map((option, index) => (
                      <div key={option.id ?? index} className="grid gap-2 rounded-md border p-3 sm:grid-cols-[1fr_auto_auto] sm:items-center">
                        <QuestionContentEditor id={`edit-option-${index}`} value={option.content ?? ""} maxLength={2000} onChange={(content) => changeOption(index, { content, orderIndex: index })} placeholder={`Option ${index + 1}`} rows={2} questionId={String(question.id)} toolbarMode="uploadOnly" />
                        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(option.isCorrect)} onChange={(event) => changeOption(index, { isCorrect: event.target.checked })} /> Correct</label>
                        <Button type="button" size="icon" variant="ghost" aria-label={`Remove option ${index + 1}`} disabled={options.length <= 2} onClick={() => setOptions((current) => current.filter((_, optionIndex) => optionIndex !== index))}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {question.type === "ESSAY" && (
              <>
                <div className="grid gap-2 sm:col-span-2">
                  <Label>Allowed submission modes</Label>
                  <div className="flex flex-wrap gap-4">{essayModes.map((mode) => <label key={mode} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={essayModesValue.includes(mode)} onChange={(event) => toggleEssayMode(mode, event.target.checked)} />{mode}</label>)}</div>
                </div>
                <div className="grid gap-2"><Label htmlFor="assessment-question-min-words">Minimum words</Label><Input id="assessment-question-min-words" type="number" min="0" value={minWords} onChange={(event) => setMinWords(event.target.value)} /></div>
                <div className="grid gap-2"><Label htmlFor="assessment-question-max-words">Maximum words</Label><Input id="assessment-question-max-words" type="number" min="0" value={maxWords} onChange={(event) => setMaxWords(event.target.value)} /></div>
                <div className="grid gap-2"><Label htmlFor="assessment-question-rubric">Rubric ID</Label><Input id="assessment-question-rubric" value={rubricId} onChange={(event) => setRubricId(event.target.value)} /></div>
                {essayModesValue.includes("FILE") && <>
                  <div className="grid gap-2"><Label htmlFor="assessment-question-extensions">Allowed file extensions</Label><Input id="assessment-question-extensions" value={allowedExtensions} onChange={(event) => setAllowedExtensions(event.target.value)} placeholder="pdf, docx" /></div>
                  <div className="grid gap-2"><Label htmlFor="assessment-question-max-file-size">Maximum file size (MB)</Label><Input id="assessment-question-max-file-size" type="number" min="0.001" max="50" step="0.1" value={maxFileSizeMb} onChange={(event) => setMaxFileSizeMb(event.target.value)} /></div>
                </>}
              </>
            )}

            {question.type === "CODING" && (
              <>
                <div className="grid gap-2 sm:col-span-2"><Label htmlFor="coding-input-description">Input description</Label><Textarea id="coding-input-description" maxLength={QUESTION_LIMITS.codingDescription} value={codingConfig.inputDescription} onChange={(event) => setCodingConfig((current) => ({ ...current, inputDescription: event.target.value }))} /></div>
                <div className="grid gap-2 sm:col-span-2"><Label htmlFor="coding-output-description">Output description</Label><Textarea id="coding-output-description" maxLength={QUESTION_LIMITS.codingDescription} value={codingConfig.outputDescription} onChange={(event) => setCodingConfig((current) => ({ ...current, outputDescription: event.target.value }))} /></div>
                <div className="grid gap-2 sm:col-span-2"><Label htmlFor="coding-constraints">Constraints</Label><Textarea id="coding-constraints" maxLength={QUESTION_LIMITS.codingDescription} value={codingConfig.constraints} onChange={(event) => setCodingConfig((current) => ({ ...current, constraints: event.target.value }))} /></div>
                <div className="grid gap-2"><Label htmlFor="coding-time-limit">Time limit (ms)</Label><Input id="coding-time-limit" type="number" min="100" max="30000" value={codingConfig.timeLimitMs} onChange={(event) => setCodingConfig((current) => ({ ...current, timeLimitMs: Number(event.target.value) }))} /></div>
                <div className="grid gap-2"><Label htmlFor="coding-memory-limit">Memory limit (MB)</Label><Input id="coding-memory-limit" type="number" min="16" max="2048" value={codingConfig.memoryLimitMb} onChange={(event) => setCodingConfig((current) => ({ ...current, memoryLimitMb: Number(event.target.value) }))} /></div>
                <div className="grid gap-2"><Label htmlFor="coding-process-limit">Process limit</Label><Input id="coding-process-limit" type="number" min="1" max="16" value={codingConfig.processLimit ?? 1} onChange={(event) => setCodingConfig((current) => ({ ...current, processLimit: Number(event.target.value) }))} /></div>
                <div className="grid gap-3 sm:col-span-2">
                  <div className="flex items-center justify-between"><Label>Languages and starter code</Label><Button type="button" size="sm" variant="outline" disabled={codingConfig.languages.length >= codingLanguages.length} onClick={() => { const language = codingLanguages.find((item) => !codingConfig.languages.some((entry) => entry.language === item)); if (language) setCodingConfig((current) => ({ ...current, languages: [...current.languages, { language, starterCode: "" }] })); }}><Plus className="h-4 w-4" /> Add language</Button></div>
                  {codingConfig.languages.map((entry, index) => (
                    <div key={entry.language} className="grid gap-2 rounded-md border p-3">
                      <div className="flex items-center justify-between"><BadgeLabel>{entry.language}</BadgeLabel><Button type="button" size="sm" variant="ghost" onClick={() => setCodingConfig((current) => ({ ...current, languages: current.languages.filter((_, languageIndex) => languageIndex !== index) }))}><Trash2 className="h-4 w-4" /> Remove</Button></div>
                      <Label htmlFor={`coding-starter-${entry.language}`}>Starter code</Label><Textarea id={`coding-starter-${entry.language}`} maxLength={QUESTION_LIMITS.starterCode} rows={5} className="font-mono" value={entry.starterCode} onChange={(event) => setCodingConfig((current) => ({ ...current, languages: current.languages.map((language, languageIndex) => languageIndex === index ? { ...language, starterCode: event.target.value } : language) }))} />
                    </div>
                  ))}
                </div>
                <div className="grid gap-3 sm:col-span-2">
                  <div className="flex items-center justify-between"><Label>Test cases</Label><Button type="button" size="sm" variant="outline" disabled={codingConfig.testCases.length >= 100} onClick={() => setCodingConfig((current) => ({ ...current, testCases: [...current.testCases, { visibility: "SAMPLE", input: "", expectedOutput: "", points: 0, orderIndex: current.testCases.length }] }))}><Plus className="h-4 w-4" /> Add test case</Button></div>
                  {codingConfig.testCases.map((testCase, index) => <CodingTestCaseEditor key={index} testCase={testCase} index={index} onChange={(update) => setCodingConfig((current) => ({ ...current, testCases: current.testCases.map((item, itemIndex) => itemIndex === index ? { ...item, ...update } : item) }))} onRemove={() => setCodingConfig((current) => ({ ...current, testCases: current.testCases.filter((_, itemIndex) => itemIndex !== index) }))} />)}
                </div>
                <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(codingConfig.networkAccessAllowed)} onChange={(event) => setCodingConfig((current) => ({ ...current, networkAccessAllowed: event.target.checked }))} /> Allow network access</label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(codingConfig.fileSystemAccessAllowed)} onChange={(event) => setCodingConfig((current) => ({ ...current, fileSystemAccessAllowed: event.target.checked }))} /> Allow file system access</label>
                </div>
              </>
            )}

            {question.type === "QUIZ" ? <div className="sm:col-span-2"><QuestionExplanationField id="assessment-question-explanation" maxLength={10000} value={explanation} onChange={setExplanation} questionId={String(question.id)} /></div> : <div className="grid gap-2 sm:col-span-2"><Label htmlFor="assessment-question-explanation">Explanation</Label><QuestionContentEditor id="assessment-question-explanation" rows={3} value={explanation} onChange={setExplanation} maxLength={10000} placeholder="Explanation" questionId={String(question.id)} /></div>}
            <DialogFooter className="sm:col-span-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" disabled={saving || !content.trim()}>{saving ? "Saving…" : "Save revision"}</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function BadgeLabel({ children }: { children: string }) {
  return <span className="text-sm font-medium">{children}</span>;
}

function CodingTestCaseEditor({ testCase, index, onChange, onRemove }: {
  testCase: CodingTestCaseDTO;
  index: number;
  onChange: (update: Partial<CodingTestCaseDTO>) => void;
  onRemove: () => void;
}) {
  return (
    <div className="grid gap-3 rounded-md border p-3 sm:grid-cols-2">
      <div className="flex items-center justify-between sm:col-span-2"><Label>Test case {index + 1}</Label><Button type="button" size="sm" variant="ghost" onClick={onRemove}><Trash2 className="h-4 w-4" /> Remove</Button></div>
      <div className="grid gap-2"><Label htmlFor={`test-case-visibility-${index}`}>Visibility</Label><Select value={testCase.visibility} onValueChange={(value) => onChange({ visibility: value as CodingTestCaseDTO["visibility"] })}><SelectTrigger id={`test-case-visibility-${index}`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="SAMPLE">Sample</SelectItem><SelectItem value="HIDDEN">Hidden</SelectItem></SelectContent></Select></div>
      <div className="grid gap-2"><Label htmlFor={`test-case-points-${index}`}>Points</Label><Input id={`test-case-points-${index}`} type="number" min="0" max="100" step="0.01" value={testCase.points} onChange={(event) => onChange({ points: Number(event.target.value) })} /></div>
      <div className="grid gap-2"><Label htmlFor={`test-case-input-${index}`}>Input</Label><Textarea id={`test-case-input-${index}`} maxLength={QUESTION_LIMITS.testCaseText} rows={4} className="font-mono" value={testCase.input} onChange={(event) => onChange({ input: event.target.value })} /></div>
      <div className="grid gap-2"><Label htmlFor={`test-case-output-${index}`}>Expected output</Label><Textarea id={`test-case-output-${index}`} maxLength={QUESTION_LIMITS.testCaseText} rows={4} className="font-mono" value={testCase.expectedOutput} onChange={(event) => onChange({ expectedOutput: event.target.value })} /></div>
    </div>
  );
}
