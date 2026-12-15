import type { QuestionDTO, QuestionOptionDTO } from "@/features/testmanagement/types";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";

export function AiQuestionReview({ questions, onChange }: { questions: QuestionDTO[]; onChange: (questions: QuestionDTO[]) => void }) {
  const update = (index: number, patch: Partial<QuestionDTO>) => onChange(questions.map((item, i) => i === index ? { ...item, ...patch } : item));
  const changeOption = (index: number, optionIndex: number, patch: Partial<QuestionOptionDTO>) => {
    const question = questions[index];
    const single = question.quizType !== "MULTIPLE_CHOICE";
    update(index, { options: (question.options ?? []).map((option, i) => ({ ...option, ...(patch.isCorrect && single ? { isCorrect: i === optionIndex } : {}), ...(i === optionIndex ? patch : {}) })) });
  };
  return <div className="space-y-4">
    <p className="text-sm text-muted-foreground">Review, edit, or remove unsuitable questions. Only remaining questions are saved when you choose Save questions.</p>
    {questions.map((question, index) => <fieldset key={index} aria-label={`Question ${index + 1}`} className="space-y-3 rounded-lg border p-4">
      <div className="flex items-center justify-between"><legend className="font-semibold">Question {index + 1}</legend><Button type="button" variant="ghost" size="sm" aria-label={`Remove question ${index + 1}`} onClick={() => onChange(questions.filter((_, i) => i !== index))}>Delete</Button></div>
      <div className="grid gap-2"><Label htmlFor={`ai-review-content-${index}`}>Question content {index + 1}</Label><Textarea id={`ai-review-content-${index}`} value={question.content ?? ""} onChange={(event) => update(index, { content: event.target.value })} /></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-2"><Label htmlFor={`ai-review-difficulty-${index}`}>Difficulty</Label><select id={`ai-review-difficulty-${index}`} className="h-10 rounded-md border bg-background px-3 text-sm" value={question.difficulty ?? "MEDIUM"} onChange={(event) => update(index, { difficulty: event.target.value as QuestionDTO["difficulty"] })}><option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option></select></div>
        <div className="grid gap-2"><Label htmlFor={`ai-review-points-${index}`}>Points</Label><Input id={`ai-review-points-${index}`} type="number" min="0.25" max="100" step="0.01" value={question.points ?? ""} onChange={(event) => update(index, { points: event.target.value === "" ? undefined : Number(event.target.value) })} /></div>
      </div>
      {question.quizType === "SHORT_ANSWER" ? <div className="grid gap-2"><Label htmlFor={`ai-review-answer-${index}`}>Answer</Label><Input id={`ai-review-answer-${index}`} value={question.answer ?? ""} onChange={(event) => update(index, { answer: event.target.value })} /></div> : <div className="space-y-2">
        {(question.options ?? []).map((option, optionIndex) => <div key={optionIndex} className="flex items-center gap-2">
          <input type={question.quizType === "MULTIPLE_CHOICE" ? "checkbox" : "radio"} name={`ai-correct-${index}`} aria-label={`Correct answer ${optionIndex + 1}`} checked={!!option.isCorrect} onChange={(event) => changeOption(index, optionIndex, { isCorrect: event.target.checked })} />
          <Input aria-label={`Answer ${optionIndex + 1}`} value={option.content ?? ""} readOnly={question.quizType === "TRUE_FALSE"} onChange={(event) => changeOption(index, optionIndex, { content: event.target.value })} />
          {question.quizType !== "TRUE_FALSE" && <Button type="button" variant="ghost" size="sm" aria-label={`Remove answer ${optionIndex + 1}`} onClick={() => update(index, { options: question.options?.filter((_, i) => i !== optionIndex) })}>Delete</Button>}
        </div>)}
        {question.quizType !== "TRUE_FALSE" && (question.options?.length ?? 0) < 10 && <Button type="button" variant="outline" size="sm" onClick={() => update(index, { options: [...(question.options ?? []), { content: "", isCorrect: false }] })}>Add answer</Button>}
      </div>}
      <div className="grid gap-2"><Label htmlFor={`ai-review-explanation-${index}`}>Explanation</Label><Textarea id={`ai-review-explanation-${index}`} value={question.explanation ?? ""} onChange={(event) => update(index, { explanation: event.target.value })} /></div>
    </fieldset>)}
    {!questions.length && <p className="text-sm text-muted-foreground">No questions remain. Generate again to continue.</p>}
  </div>;
}
