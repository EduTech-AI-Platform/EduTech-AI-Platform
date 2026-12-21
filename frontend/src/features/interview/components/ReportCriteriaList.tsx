import { useState } from "react";
import { BookOpen, MessageSquare, RotateCcw, Copy } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { INTERVIEW_TARGET_LEVELS, targetLevelLabel } from "@/features/testmanagement/utils/interview_target_levels";
import {
  formatMs,
  type CriterionScore,
  type Evidence,
  type RubricCriterionSnapshot,
  type RubricSnapshot,
} from "../api/interview_http.api";
import { levelFor, scoreProblem, needsGrounds, changed, type DraftScore } from "../utils/reportScores";

const help = {
  INDEPENDENT: "Independent",
  SELF_CORRECTED: "Self-corrected",
  PROMPTED: "Prompted",
  HINTED: "Hinted",
  AFTER_EXPLANATION: "After explanation",
  INSUFFICIENT_EVIDENCE: "Insufficient evidence",
};
const order = (level?: string | null) => INTERVIEW_TARGET_LEVELS.findIndex((item) => item.value === level);

function Competence({ criterion, ai }: { criterion: RubricCriterionSnapshot; ai?: CriterionScore }) {
  const target = criterion.targetLevel,
    shown = ai?.demonstratedLevel;
  const below = !!target && !!shown && order(shown) < order(target);
  const text =
    target && shown
      ? shown === target
        ? `Met the ${targetLevelLabel(target)} target`
        : `Showed ${targetLevelLabel(shown)}, target ${targetLevelLabel(target)}`
      : target
        ? `Target ${targetLevelLabel(target)}`
        : shown
          ? targetLevelLabel(shown)
          : "";
  return (
    <p className="text-xs text-muted-foreground">
      <span data-below={below || undefined} className={below ? "font-semibold text-amber-700" : ""}>
        {text}
      </span>
      {ai?.assistance && (text ? " · " : "") + help[ai.assistance]}
    </p>
  );
}

interface Props {
  rubric: RubricSnapshot;
  ai: CriterionScore[];
  draft: Record<string, DraftScore>;
  editable: boolean;
  onChange: (key: string, next: DraftScore) => void;
  onEvidence: (evidence: Evidence) => void;
  visible: string[];
  enterprise?: boolean;
  answers: import("../api/interview_http.api").TranscriptSegment[];
}
const link = "inline-flex items-center gap-1.5 min-h-9 font-medium text-blue-800 dark:text-blue-300 hover:underline";
function Criterion({
  enterprise, answers, criterion: c,
  ai,
  item,
  editable,
  onChange,
  onEvidence,
  index,
}: {
  criterion: RubricCriterionSnapshot;
  ai?: CriterionScore;
  item: DraftScore;
  index: number;
} & Pick<Props, "onChange" | "onEvidence" | "editable" | "enterprise" | "answers">) {
  const [writing, setWriting] = useState(false);
  const [dialog, setDialog] = useState<"rubric" | "question">();
  const [question, setQuestion] = useState("");
  const problem = scoreProblem(item.score, c);
  const grounds = needsGrounds(item, ai);
  const missing = ai?.assistance === "INSUFFICIENT_EVIDENCE";
  const zeroWithoutEvidence = missing && !!item.score.trim() && Number(item.score) === 0;
  const edited = changed(item, ai);
  const aiScore = ai?.score ?? null;
  const delta = !problem && aiScore !== null ? Number((Number(item.score) - aiScore).toFixed(2)) : 0;
  return (
    <li
      id={`criterion-${c.key}`}
      aria-labelledby={`criterion-name-${c.key}`}
      className="scroll-my-28 space-y-3 p-4 text-sm sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 id={`criterion-name-${c.key}`} className="font-semibold">
            <span aria-hidden className="mr-2 text-xs text-muted-foreground">
              {String(index + 1).padStart(2, "0")}
            </span>
            {c.name}
          </h3>
          <Competence criterion={c} ai={ai} />
        </div>
        <span
          className={`rounded-full px-2 py-1 text-xs font-medium ${problem || grounds || zeroWithoutEvidence ? "bg-amber-50 text-amber-900" : edited ? "bg-blue-50 text-blue-800" : "bg-emerald-50 text-emerald-800"}`}
        >
          {problem
            ? "Needs scoring"
            : grounds
              ? "Reason required"
              : zeroWithoutEvidence
                ? editable
                  ? "Review needed"
                  : "Insufficient evidence"
                : edited
                  ? "Edited"
                  : "AI score retained"}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-y-3 rounded-xl bg-slate-50 py-3 text-xs text-muted-foreground sm:grid-cols-3 dark:bg-muted">
        <div className="px-3 sm:px-5">
          {edited && aiScore !== null ? `AI gave ${aiScore}` : "AI score"}
          <p className="mt-2">
            <b className="text-base text-foreground">{aiScore ?? "—"}</b> / {c.maxScore}
          </p>
        </div>
        <div className="border-l px-3 sm:px-5">
          {editable ? "Your score" : "Final score"}
          <div className="mt-1 flex flex-wrap items-center gap-1">
            {editable ? (
              <input
                inputMode="decimal"
                aria-label={`Reviewer score for ${c.name}`}
                aria-invalid={!!problem}
                value={item.score}
                placeholder="—"
                className={`h-10 w-16 rounded-lg border bg-background text-center text-base font-semibold text-foreground ${problem ? "border-amber-500" : ""}`}
                onChange={(event) => {
                  const score = event.target.value.replace(",", ".");
                  onChange(c.key, { ...item, score, levelLabel: score.trim() ? levelFor(c, Number(score)) : null });
                }}
              />
            ) : (
              <b className="text-base text-foreground">{item.score || "—"}</b>
            )}{" "}
            / {c.maxScore}
            {!!delta && (
              <span className="text-blue-700 dark:text-blue-300">
                {delta > 0 ? "+" : ""}
                {delta}
              </span>
            )}
          </div>
          {problem && editable && (
            <p className="mt-1 text-amber-800 dark:text-amber-300">{item.score ? problem : "Not scored"}</p>
          )}
        </div>
        <div className="col-span-2 px-3 sm:col-span-1 sm:border-l sm:px-5">
          Rubric level
          <p className="mt-2 text-sm font-semibold text-foreground">
            {problem ? "Not assessed" : item.levelLabel || (zeroWithoutEvidence ? "Insufficient evidence" : "No level")}
          </p>
        </div>
      </div>
      {ai?.rationale && (
        <p className="whitespace-pre-wrap border-l-2 border-blue-200 pl-3">
          <b>AI · </b>
          {ai.rationale}
        </p>
      )}
      {editable && (writing || grounds || enterprise) ? (
        <label className="block">
          Rationale for {c.name}
          {grounds && (
            <span className="block text-xs text-amber-800 dark:text-amber-300">
              Explain your score before approving.
            </span>
          )}
          <textarea
            aria-label={`Rationale for ${c.name}`}
            rows={3}
            className="mt-2 w-full rounded-lg border bg-background p-2"
            value={item.rationale}
            onChange={(event) => {
              setWriting(true);
              onChange(c.key, { ...item, rationale: event.target.value });
            }}
          />
        </label>
      ) : (
        item.rationale !== ai?.rationale && (
          <p className="whitespace-pre-wrap">
            <b>Reviewer · </b>
            {item.rationale}
          </p>
        )
      )}
      <div className="flex flex-wrap gap-x-4 text-[13px] print:hidden">
        <button className={link} onClick={() => setDialog("rubric")}>
          <BookOpen size={16} />
          Rubric
        </button>
        {editable && (
          <button className={link} aria-label={`Edit comment for ${c.name}`} onClick={() => setWriting(!writing)}>
            <MessageSquare size={15} />
            {writing ? "Done" : "Comment"}
          </button>
        )}
        {editable &&
          ai &&
          (delta !== 0 || (problem && item.score !== String(aiScore ?? "")) || (aiScore === null && !!item.score)) && (
            <button
              className={link}
              onClick={() => onChange(c.key, { ...item, score: String(aiScore ?? ""), levelLabel: ai.levelLabel ?? null })}
            >
              <RotateCcw size={15} />
              Restore AI score
            </button>
          )}
        {editable && missing && (
          <button className={link + " ml-auto"} onClick={() => setDialog("question")}>
            Follow up
          </button>
        )}
      </div>
      {editable && enterprise && <label className="block text-xs font-medium">Cite a candidate answer
        <select aria-label={`Evidence for ${c.name}`} className="mt-1 block w-full rounded border bg-background p-2" value=""
          onChange={event => {
            if (!event.target.value) return;
            const segment = answers[Number(event.target.value)];
            if (segment) onChange(c.key, { ...item, evidence: [...item.evidence, { quote: segment.text.slice(0, 260), startMs: segment.startMs }] });
          }}>
          <option value="">Choose an answer…</option>
          {answers.map((answer, i) => <option key={i} value={i} disabled={item.evidence.some(e => e.startMs === answer.startMs)}>
            #{i + 1} · {formatMs(answer.startMs)} · {answer.text.slice(0, 75)}
          </option>)}
        </select>
      </label>}
      {item.evidence.map((e, i) => (
        <div className="flex gap-2" key={i}>
        <button
          key={i}
          disabled={e.startMs == null}
          onClick={() => onEvidence(e)}
          className="flex w-full gap-2 rounded-lg bg-blue-50 p-2 text-left text-[13px] text-blue-950 hover:bg-blue-100"
        >
          {e.startMs != null && <b>{formatMs(e.startMs)}</b>}“{e.quote}”
        </button>
        {editable && enterprise && <button type="button" aria-label={`Remove citation ${i + 1} for ${c.name}`}
          onClick={() => onChange(c.key, { ...item, evidence: item.evidence.filter((_, index) => index !== i) })}>Remove</button>}
        </div>
      ))}
      <Dialog
        open={!!dialog}
        onOpenChange={(open) => {
          if (!open) setDialog(undefined);
        }}
      >
        <DialogContent className="max-h-[85dvh] overflow-auto">
          <DialogHeader>
            <DialogTitle>
              {dialog === "rubric" ? "Rubric" : "Draft a follow-up question"} · {c.name}
            </DialogTitle>
            <DialogDescription>
              {dialog === "rubric"
                ? c.description || `From 0 to ${c.maxScore} points`
                : "Copy the question to discuss it separately."}
            </DialogDescription>
          </DialogHeader>
          {dialog === "rubric" ? (
            c.levels.length ? (
              c.levels.map((l) => (
                <p key={l.label} className="border-t pt-3 text-sm">
                  <b>
                    {l.label} · {l.min} – {l.max}
                  </b>
                  <br />
                  {l.description}
                </p>
              ))
            ) : (
              <p>This criterion has no levels.</p>
            )
          ) : (
            <>
              <textarea
                aria-label="Follow-up question"
                className="rounded-lg border p-3"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
              <button
                disabled={!question.trim()}
                className={link}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(question);
                    toast.success("Copied");
                  } catch {
                    toast.error("Copy the question manually");
                  }
                }}
              >
                <Copy size={16} />
                Copy question
              </button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </li>
  );
}

export function ReportCriteriaList({ rubric, ai, draft, editable, onChange, onEvidence, visible, answers, enterprise }: Props) {
  const [focused, setFocused] = useState<string>();
  return (
    <ul
      aria-label="Criteria scores"
      className="divide-y"
      onFocus={(e) => setFocused(e.target.closest("li")?.id)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(undefined);
      }}
    >
      {rubric.criteria.map(
        (c, index) =>
          (visible.includes(c.key) || focused === "criterion-" + c.key) && (
            <Criterion
              key={c.key}
              enterprise={enterprise} answers={answers} criterion={c}
              index={index}
              ai={ai.find((a) => a.key === c.key)}
              item={draft[c.key] ?? { score: "", rationale: "", levelLabel: null, evidence: [] }}
              editable={editable}
              onChange={onChange}
              onEvidence={onEvidence}
            />
          ),
      )}
      {!visible.length && !focused && <li className="p-5 text-sm text-muted-foreground">No matching criteria.</li>}
    </ul>
  );
}
