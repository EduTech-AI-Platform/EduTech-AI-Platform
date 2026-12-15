import { formatMs, type CriterionScore, type Evidence, type RubricSnapshot } from "../api/interview_http.api";

export interface DraftScore { score: string; levelLabel: string | null; rationale: string }

import { levelFor, scoreProblem } from "../utils/reportScores";

interface Props {
  rubric: RubricSnapshot;
  ai: CriterionScore[];
  draft: Record<string, DraftScore>;
  editable: boolean;
  onChange: (key: string, next: DraftScore) => void;
  onEvidence: (evidence: Evidence) => void;
}

export function ReportCriteriaTable({ rubric, ai, draft, editable, onChange, onEvidence }: Props) {
  return <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
    <table aria-label="Criteria scores" className="w-full min-w-[720px] text-left text-sm">
      <thead className="bg-[#f8f9ff] text-xs uppercase tracking-wide text-slate-500"><tr>
        <th className="px-4 py-3">Criterion</th><th className="px-4 py-3">AI score</th><th className="px-4 py-3">{editable ? "Reviewer score" : "Final score"}</th><th className="px-4 py-3">Rationale and evidence</th>
      </tr></thead>
      <tbody className="divide-y divide-slate-100">{rubric.criteria.map(criterion => {
        const proposal = ai.find(item => item.key === criterion.key);
        const current = draft[criterion.key];
        const problem = current ? scoreProblem(current.score, criterion) : "";
        return <tr key={criterion.key} className="align-top">
          <td className="px-4 py-4"><p className="font-semibold text-slate-900">{criterion.name}</p>{criterion.description && <p className="mt-1 text-xs text-slate-500">{criterion.description}</p>}</td>
          <td className="px-4 py-4 tabular-nums"><p className="font-semibold">{proposal ? `${proposal.score} / ${criterion.maxScore}` : "—"}</p>{proposal?.levelLabel && <p className="text-xs text-slate-500">{proposal.levelLabel}</p>}</td>
          <td className="px-4 py-4">{editable && current ? <div className="space-y-1">
            <div className="flex items-center gap-2"><input aria-label={`Reviewer score for ${criterion.name}`} inputMode="decimal" aria-invalid={!!problem}
              className={`w-20 rounded-md border px-2 py-1.5 text-right font-mono font-semibold ${problem ? "border-red-400 bg-red-50" : "border-slate-200"}`} value={current.score}
              onChange={event => { const value = event.target.value.replace(",", "."); onChange(criterion.key, { ...current, score: value, levelLabel: levelFor(criterion, Number(value)) }); }} />
              <span className="text-xs text-slate-500">/ {criterion.maxScore}</span></div>
            {problem ? <p className="text-xs text-red-700">{problem}</p> : current.levelLabel && <p className="text-xs text-slate-500">Level: {current.levelLabel}</p>}
          </div> : <p className="font-semibold tabular-nums">{current ? `${current.score} / ${criterion.maxScore}` : "—"}</p>}</td>
          <td className="px-4 py-4">{editable && current
            ? <textarea aria-label={`Rationale for ${criterion.name}`} rows={3} className="w-full rounded-md border border-slate-200 p-2 text-sm" value={current.rationale} onChange={event => onChange(criterion.key, { ...current, rationale: event.target.value })} />
            : <p className="whitespace-pre-wrap text-slate-700">{current?.rationale ?? proposal?.rationale}</p>}
            {!!proposal?.evidence.length && <ul className="mt-2 space-y-1">{proposal.evidence.map((item, index) =>
              <li key={index}><button type="button" className="text-left text-xs text-blue-800 hover:underline" onClick={() => onEvidence(item)}>
                <span className="font-mono">{formatMs(item.startMs)}</span> “{item.quote}”</button></li>)}</ul>}
          </td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}
