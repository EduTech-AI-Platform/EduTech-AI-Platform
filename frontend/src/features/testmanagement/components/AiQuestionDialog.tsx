import { AiQuestionReview } from "./AiQuestionReview";
import { validateAiDrafts } from "./ai-question-review-validation";
import { useRef, useState, type FormEvent } from "react";
import { questionApi } from "@/features/testmanagement/api";
import type { QuestionDTO } from "@/features/testmanagement/types";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { toast } from "sonner";

type Request = {
  bankId: string; topic: string; quizType: NonNullable<QuestionDTO["quizType"]>;
  difficulty: NonNullable<QuestionDTO["difficulty"]>; count: string;
  learnerLevel: string; language: string; instructions: string; referenceText: string;
};

type FieldErrors = Partial<Record<keyof Request, string>>;

function validateParameters(form: Request): FieldErrors {
  const errors: FieldErrors = {};
  if (!form.topic.trim()) errors.topic = "Please enter a subject or topic.";
  else if (form.topic.length > 1000) errors.topic = "The topic must not exceed 1,000 characters.";
  if (!/^\d+$/.test(form.count) || Number(form.count) < 1 || Number(form.count) > 10) {
    errors.count = "The number of questions must be an integer from 1 to 10.";
  }
  const limits = { learnerLevel: 2000, language: 100, instructions: 4000, referenceText: 12000 } as const;
  for (const [field, limit] of Object.entries(limits) as Array<[keyof typeof limits, number]>) {
    if (form[field].length > limit) errors[field] = `Must not exceed ${limit} characters.`;
  }
  return errors;
}

export function AiQuestionDialog({ bankId, bankName, tags, onGenerated, disabled = false, bankType = "QUIZ" }: {
  bankId: string; bankName: string; tags: string[]; disabled?: boolean; bankType?: "QUIZ" | "ESSAY" | "CODING"; onGenerated: (questions: QuestionDTO[]) => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [drafts, setDrafts] = useState<QuestionDTO[] | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const submitting = useRef(false);
  const [essayCriteria, setEssayCriteria] = useState("");
  const [codingLanguage, setCodingLanguage] = useState("");
  const [form, setForm] = useState<Request>({ bankId, topic: "", quizType: "SINGLE_CHOICE", difficulty: "MEDIUM", count: "2", learnerLevel: "", language: "English", instructions: "", referenceText: "" });
  const update = (patch: Partial<Request>) => {
    setForm((current) => ({ ...current, ...patch }));
    setFieldErrors((current) => {
      const next = { ...current };
      (Object.keys(patch) as Array<keyof Request>).forEach((key) => delete next[key]);
      return next;
    });
  };
  const generateQuestions = async () => {
    if (submitting.current) return;
    const errors = validateParameters(form);
    const specificInstructions = bankType === "ESSAY"
      ? (essayCriteria.trim() ? `Essay assessment criteria and expected response: ${essayCriteria.trim()}` : "")
      : bankType === "CODING"
        ? (codingLanguage ? `Programming language: ${codingLanguage}` : "")
        : "";
    const instructions = [specificInstructions, form.instructions.trim()].filter(Boolean).join("\n\n");
    if (instructions.length > 4000) errors.instructions = "Combined instructions must not exceed 4000 characters.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    submitting.current = true;
    setPending(true);
    try {
      const questions = await questionApi.generateWithAi({ ...form, instructions, bankId, quizType: bankType === "QUIZ" ? form.quizType : undefined, topic: form.topic.trim(), count: Number(form.count) });
      setDrafts(questions);
      setValidationError(null);
    } catch {
      toast.error("Unable to generate questions. Check the AI configuration and try again.");
    } finally { submitting.current = false; setPending(false); }
  };
  const submit = (event: FormEvent) => { event.preventDefault(); event.stopPropagation(); void generateQuestions(); };
  const save = async () => {
    if (submitting.current || !drafts) return;
    const error = validateAiDrafts(drafts);
    setValidationError(error);
    if (error) return;
    submitting.current = true;
    setPending(true);
    try {
      await onGenerated(drafts);
      setDrafts(null);
      setOpen(false);
      toast.success("Questions saved to the bank.");
    } catch {
      toast.error("Unable to save questions. Please try again.");
    } finally { submitting.current = false; setPending(false); }
  };
  const close = () => { setDrafts(null); setValidationError(null); setFieldErrors({}); setOpen(false); };
  return <>
    <Button type="button" variant="outline" disabled={disabled} onClick={() => setOpen(true)}>✨ Generate with AI</Button>
    <Dialog open={open} onOpenChange={(value) => { if (!pending) { if (value) setOpen(true); else close(); } }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader><DialogTitle>{drafts ? "Generated questions" : bankType === "ESSAY" ? "Generate essay questions with AI" : bankType === "CODING" ? "Generate coding problems with AI" : "Generate with AI"}</DialogTitle><DialogDescription>{drafts ? "Review and edit questions before saving." : bankType === "ESSAY" ? "Create essay prompts with suggested answers and grading criteria." : bankType === "CODING" ? "Create programming problems with input, output and test cases." : "Generate draft questions based on your topic and requirements."}</DialogDescription></DialogHeader>
        {drafts ? <div className="space-y-4">
          <fieldset disabled={pending}><AiQuestionReview questions={drafts} onChange={(questions) => { setDrafts(questions); setValidationError(null); }} /></fieldset>
          {validationError && <p role="alert" className="text-sm text-destructive">{validationError}</p>}
          <DialogFooter><Button type="button" variant="outline" disabled={pending} onClick={close}>Cancel</Button><Button type="button" variant="outline" disabled={pending} onClick={() => void generateQuestions()}>Regenerate</Button><Button type="button" disabled={pending || !drafts.length} onClick={() => void save()}>{pending ? "Processing..." : "Save questions"}</Button></DialogFooter>
        </div> : <form onSubmit={submit} noValidate className="space-y-4">
          <div className="grid gap-2"><Label htmlFor="ai-topic">Subject / topic *</Label><Input id="ai-topic" required maxLength={1000} aria-invalid={!!fieldErrors.topic} aria-describedby={fieldErrors.topic ? "ai-topic-error" : undefined} value={form.topic} onChange={(e) => update({ topic: e.target.value })} />{fieldErrors.topic && <p id="ai-topic-error" role="alert" className="text-sm text-destructive">{fieldErrors.topic}</p>}<p className="text-xs text-muted-foreground">{form.topic.length}/1000 characters</p></div>
          <div className="grid gap-4 sm:grid-cols-2">
            {bankType === "QUIZ" && <div className="grid gap-2"><Label>Question bank and tags</Label><div className="rounded-md border bg-muted/30 p-2 text-sm">{bankName} · {tags.length ? tags.join(", ") : "No tags"}</div></div>}
            {bankType === "QUIZ" ? <div className="grid gap-2"><Label htmlFor="ai-type">Question type</Label><select id="ai-type" className="h-10 rounded-md border bg-background px-3 text-sm" value={form.quizType} onChange={(e) => update({ quizType: e.target.value as Request["quizType"] })}><option value="SINGLE_CHOICE">Single correct answer</option><option value="MULTIPLE_CHOICE">Multiple correct answers</option><option value="TRUE_FALSE">True / False</option><option value="SHORT_ANSWER">Short answer</option></select></div> : null}
            <div className="grid gap-2"><Label htmlFor="ai-difficulty">Difficulty</Label><select id="ai-difficulty" className="h-10 rounded-md border bg-background px-3 text-sm" value={form.difficulty} onChange={(e) => update({ difficulty: e.target.value as Request["difficulty"] })}><option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option></select></div>
            <div className="grid gap-2"><Label htmlFor="ai-count">Number of questions (1–10)</Label><Input id="ai-count" type="number" min={1} max={10} step={1} required aria-invalid={!!fieldErrors.count} aria-describedby={fieldErrors.count ? "ai-count-error" : undefined} value={form.count} onChange={(e) => update({ count: e.target.value })} />{fieldErrors.count && <p id="ai-count-error" role="alert" className="text-sm text-destructive">{fieldErrors.count}</p>}</div>
          </div>
          {bankType === "QUIZ" && <div className="grid gap-2"><Label htmlFor="ai-level">Learner level and covered topics</Label><Textarea id="ai-level" maxLength={2000} aria-invalid={!!fieldErrors.learnerLevel} aria-describedby={fieldErrors.learnerLevel ? "ai-level-error" : undefined} value={form.learnerLevel} onChange={(e) => update({ learnerLevel: e.target.value })} />{fieldErrors.learnerLevel && <p id="ai-level-error" role="alert" className="text-sm text-destructive">{fieldErrors.learnerLevel}</p>}<p className="text-xs text-muted-foreground">{form.learnerLevel.length}/2000 characters</p></div>}
          {bankType === "ESSAY" && <div className="grid gap-2"><Label htmlFor="ai-essay-criteria">Expected answer and grading focus</Label><Textarea id="ai-essay-criteria" maxLength={2000} placeholder="For example: compare approaches, include examples, and assess reasoning and accuracy." value={essayCriteria} onChange={(e) => { setEssayCriteria(e.target.value); setFieldErrors((current) => ({ ...current, instructions: undefined })); }} /><p className="text-xs text-muted-foreground">Describe the response and rubric criteria you want the AI to consider.</p></div>}
          {bankType === "CODING" && <><div className="grid gap-2"><Label htmlFor="ai-coding-language">Programming language</Label><select id="ai-coding-language" className="h-10 rounded-md border bg-background px-3 text-sm" value={codingLanguage} onChange={(e) => setCodingLanguage(e.target.value)}><option value="">No preference</option><option value="JAVA">Java</option><option value="PYTHON">Python</option><option value="CPP">C++</option></select></div></>}
          <div className="grid gap-2"><Label htmlFor="ai-language">Output language</Label><Input id="ai-language" maxLength={100} aria-invalid={!!fieldErrors.language} aria-describedby={fieldErrors.language ? "ai-language-error" : undefined} value={form.language} onChange={(e) => update({ language: e.target.value })} />{fieldErrors.language && <p id="ai-language-error" role="alert" className="text-sm text-destructive">{fieldErrors.language}</p>}<p className="text-xs text-muted-foreground">{form.language.length}/100 characters</p></div>
          <div className="grid gap-2"><Label htmlFor="ai-instructions">Additional AI instructions</Label><Textarea id="ai-instructions" maxLength={4000} aria-invalid={!!fieldErrors.instructions} aria-describedby={fieldErrors.instructions ? "ai-instructions-error" : undefined} value={form.instructions} onChange={(e) => update({ instructions: e.target.value })} />{fieldErrors.instructions && <p id="ai-instructions-error" role="alert" className="text-sm text-destructive">{fieldErrors.instructions}</p>}<p className="text-xs text-muted-foreground">{form.instructions.length}/4000 characters</p></div>
          {bankType === "QUIZ" && <div className="grid gap-2"><Label htmlFor="ai-reference">Reference material / source code</Label><Textarea id="ai-reference" maxLength={12000} aria-invalid={!!fieldErrors.referenceText} aria-describedby={fieldErrors.referenceText ? "ai-reference-error" : undefined} value={form.referenceText} onChange={(e) => update({ referenceText: e.target.value })} />{fieldErrors.referenceText && <p id="ai-reference-error" role="alert" className="text-sm text-destructive">{fieldErrors.referenceText}</p>}<p className="text-xs text-muted-foreground">{form.referenceText.length}/12000 characters</p></div>}
          <DialogFooter><Button type="button" variant="outline" disabled={pending} onClick={close}>Cancel</Button><Button type="submit" disabled={pending}>{pending ? "Generating questions..." : "Generate questions"}</Button></DialogFooter>
        </form>}
      </DialogContent>
    </Dialog>
  </>;
}
