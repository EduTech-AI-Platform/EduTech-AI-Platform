import { CompetenceSummary } from "@/features/interviewmanagement/components/CompetenceSummary";
import { formatMs, type CriterionScore, type Evidence, type RubricSnapshot, type TranscriptSegment } from "../api/interview_http.api";

export interface DraftScore { score: string; levelLabel: string | null; rationale: string; evidence: Evidence[] }

import { levelFor, scoreProblem } from "../utils/reportScores";

interface Props {
  rubric: RubricSnapshot;
  ai: CriterionScore[];
  draft: Record<string, DraftScore>;
  editable: boolean;
  transcript?: TranscriptSegment[];
  enterprise?: boolean;
  practice?: boolean;
  course?: boolean;
  onChange: (key: string, next: DraftScore) => void;
  onEvidence: (evidence: Evidence) => void;
}

export function ReportCriteriaTable({ rubric, ai, draft, editable, onChange, onEvidence, transcript, enterprise, course, practice }: Props) {
  const answers = transcript?.filter(segment => segment.speaker === "CANDIDATE") ?? [];
  return <div className="overflow-x-auto rounded-xl border border-border bg-card">
    <table aria-label="Criteria scores" className="w-full min-w-[720px] text-left text-sm">
      <thead className="bg-muted/50 text-xs font-medium text-muted-foreground"><tr>
        <th className="px-4 py-3">{course ? "Module" : "Criterion"}</th>{!practice && <><th className="px-4 py-3">AI score</th><th className="px-4 py-3">{editable ? "Reviewer score" : "Final score"}</th></>}<th className="px-4 py-3">Rationale and evidence</th>
      </tr></thead>
      <tbody className="divide-y divide-border">{rubric.criteria.map(criterion => {
        const proposal = ai.find(item => item.key === criterion.key);
        const current = draft[criterion.key];
        const evidence = current?.evidence ?? proposal?.evidence ?? [];
        const problem = current ? scoreProblem(current.score, criterion) : "";
        return <tr key={criterion.key} className="align-top hover:bg-muted/20">
          <td className="min-w-44 px-4 py-4"><p className="font-semibold text-foreground">{criterion.name}</p>{!course && !practice && <CompetenceSummary target={criterion.targetLevel} evidence={proposal} />}{criterion.description && <p className="mt-1 text-xs text-muted-foreground">{criterion.description}</p>}</td>
          {!practice && <><td className="px-4 py-4 tabular-nums"><p className="font-semibold">{proposal?.score != null ? `${proposal.score} / ${criterion.maxScore}` : "—"}</p>{proposal?.score == null && <p className="text-xs text-amber-800">Unscored</p>}{proposal?.levelLabel && <p className="text-xs text-muted-foreground">{proposal.levelLabel}</p>}</td>
          <td className="px-4 py-4">{editable && current ? <div className="space-y-1">
            <div className="flex items-center gap-2"><input aria-label={`Reviewer score for ${criterion.name}`} inputMode="decimal" aria-invalid={!!problem}
              className={`w-20 rounded-md border px-2 py-1.5 text-right font-mono font-semibold ${problem ? "border-red-400 bg-red-50" : "border-border"}`} value={current.score}
              onChange={event => { const value = event.target.value.replace(",", "."); onChange(criterion.key, { ...current, score: value, levelLabel: value.trim() ? levelFor(criterion, Number(value)) : null }); }} />
              <span className="text-xs text-muted-foreground">/ {criterion.maxScore}</span></div>
            {problem ? <p className="text-xs text-red-700">{problem}</p> : current.levelLabel && <p className="text-xs text-muted-foreground">Level: {current.levelLabel}</p>}
          </div> : <p className="font-semibold tabular-nums">{current?.score ? `${current.score} / ${criterion.maxScore}` : "—"}</p>}</td></>}
          <td className="px-4 py-4">{editable && current
            ? <textarea aria-label={`Rationale for ${criterion.name}`} rows={3} className="w-full rounded-md border border-border p-2 text-sm" value={current.rationale} onChange={event => onChange(criterion.key, { ...current, rationale: event.target.value })} />
            : <p className="whitespace-pre-wrap text-foreground">{current?.rationale ?? proposal?.rationale}</p>}
            {editable && enterprise && current && <label className="mt-2 block text-xs font-medium">Cite a candidate answer
              <select aria-label={`Evidence for ${criterion.name}`} value="" className="mt-1 block w-full max-w-xs rounded-md border bg-background p-1.5"
                onChange={event => {
                  if (!event.target.value) return;
                  const segment = answers[Number(event.target.value)];
                  if (!segment) return;
                  onChange(criterion.key, { ...current, evidence: [...evidence, { quote: segment.text.slice(0, 260), startMs: segment.startMs }] });
                }}>
                <option value="">Choose an answer…</option>
                {answers.map((answer, index) => <option key={index} value={index} disabled={evidence.some(e => e.startMs === answer.startMs)}>
                  #{index + 1} · {formatMs(answer.startMs)} · {answer.text.slice(0, 75)}
                </option>)}
              </select>
            </label>}
            {!!evidence.length && <ul className="mt-2 space-y-1">{evidence.map((item, index) =>
              <li key={index} className="flex items-start gap-2"><button type="button" className="text-left text-xs text-primary underline underline-offset-4" onClick={() => onEvidence(item)}>
                <span className="font-mono">{formatMs(item.startMs)}</span> “{item.quote}”</button>
                {editable && enterprise && current && <button type="button" aria-label={`Remove citation ${index + 1} for ${criterion.name}`} className="text-xs text-muted-foreground" onClick={() => onChange(criterion.key, { ...current, evidence: evidence.filter((_, i) => i !== index) })}>Remove</button>}</li>)}</ul>}
          </td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}
