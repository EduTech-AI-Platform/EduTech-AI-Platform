import { useMutation } from "@tanstack/react-query";
import { Button } from "@/shared/components/ui/button";
import { auditApi, type AuditSet } from "../audit-course/audit-api";
import type { CourseOutcome } from "../../api/interview-template.api";
import type { InterviewSet } from "../interview-questions/interview-api";

const levels = {
  REMEMBER: "L1 · Remember", UNDERSTAND: "L2 · Understand", APPLY: "L3 · Apply",
  ANALYZE: "L4 · Analyze", EVALUATE: "L5 · Evaluate", CREATE: "L6 · Create",
};

export interface AuditGuide extends InterviewSet {
  modules?: { moduleId: string; moduleTitle: string }[];
}

export async function auditGuides(): Promise<AuditGuide[]> {
  return (await auditApi.list()).map((set: AuditSet) => ({
    id: set.id, title: set.courseTitle + " · " + set.title, updatedAt: set.updatedAt,
    questions: set.questions.map(question => ({ ...question, category: "THEORY" as const })),
    modules: Array.from(new Map(set.questions.flatMap(question => question.sources.map(({ moduleId, moduleTitle }) =>
      [moduleId, { moduleId, moduleTitle }] as const))).values()),
  }));
}

export function initialOutcomes(guide: AuditGuide): CourseOutcome[] {
  const modules = guide.modules ?? [];
  return modules.map((module, i) => ({
    ...module, bloomLevel: "UNDERSTAND", description: "",
    weight: Math.floor(100 / modules.length) + (i < 100 % modules.length ? 1 : 0),
  }));
}

export function validOutcomes(rows: CourseOutcome[]) {
  return rows.length > 0 && rows.every(row => row.moduleId && row.description.trim() && row.description.length <= 1000 &&
    Object.hasOwn(levels, row.bloomLevel) && Number.isInteger(row.weight) && row.weight > 0)
    && new Set(rows.map(row => row.moduleId)).size === rows.length
    && rows.reduce((sum, row) => sum + row.weight, 0) === 100;
}

export function OutcomeSummary({ rows }: { rows: CourseOutcome[] }) {
  return <section className="space-y-2 text-sm">
    <h3 className="font-medium">Course learning outcomes</h3>
    {rows.map(row => <div key={row.moduleId} className="rounded-lg border p-3">
      <p className="font-medium">{row.moduleTitle ?? "Module"} · {levels[row.bloomLevel]} · {row.weight}%</p>
      <p className="mt-1 break-words text-muted-foreground">{row.description}</p>
    </div>)}
  </section>;
}

interface EditorProps {
  setId: string;
  rows: CourseOutcome[];
  onChange: (rows: CourseOutcome[]) => void;
  approved: boolean;
  onApprove: (value: boolean) => void;
}

export function OutcomeEditor({ setId, rows, onChange, approved, onApprove }: EditorProps) {
  const suggestion = useMutation({
    mutationFn: async () => {
      const proposed = await auditApi.suggestOutcomes(setId);
      if (!validOutcomes(proposed) || proposed.length !== rows.length ||
          rows.some(row => !proposed.some(item => item.moduleId === row.moduleId))) throw new Error("Invalid outcomes");
      return rows.map(row => ({ ...proposed.find(item => item.moduleId === row.moduleId)!, moduleTitle: row.moduleTitle }));
    },
  });
  function change(index: number, value: Partial<CourseOutcome>) {
    onChange(rows.map((row, i) => i === index ? { ...row, ...value } : row));
  }
  return <section className="space-y-3 rounded-xl border p-4 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-medium">Course learning outcomes</h3>
      <Button type="button" variant="outline" size="sm" disabled={suggestion.isPending || !rows.length}
        onClick={() => { onApprove(false); suggestion.mutate(undefined, { onSuccess: onChange }); }}>
        {suggestion.isPending ? "Generating…" : "Suggest outcomes"}
      </Button>
    </div>
    <p className="text-muted-foreground">Define what learners should demonstrate. AI suggestions replace the current outcomes and require your review.</p>
    {suggestion.isError && <p role="alert" className="text-destructive">Suggestions unavailable. Enter outcomes manually or try again.</p>}
    {!rows.length && <p role="alert" className="text-destructive">This audit has no module sources. Select a different audit.</p>}
    <fieldset disabled={suggestion.isPending} className="space-y-3">
      {rows.map((row, i) => <fieldset key={row.moduleId} className="grid gap-3 border-t pt-2 md:grid-cols-[minmax(0,1fr)_11rem_6rem]">
        <legend className="font-medium">{row.moduleTitle}</legend>
        <label className="grid gap-1">Expected evidence
          <textarea className="min-h-16 rounded-md border bg-background px-3 py-2" maxLength={1000} required value={row.description}
            onChange={event => change(i, { description: event.target.value })} />
        </label>
        <label className="grid content-start gap-1">Bloom level
          <select className="h-9 rounded-md border bg-background px-2" value={row.bloomLevel}
            onChange={event => change(i, { bloomLevel: event.target.value as CourseOutcome["bloomLevel"] })}>
            {Object.entries(levels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
          </select>
        </label>
        <label className="grid content-start gap-1">Weight (%)
          <input type="number" min={1} max={100} required className="h-9 w-full rounded-md border bg-background px-2" value={row.weight || ""}
            onChange={event => change(i, { weight: Number(event.target.value) })} />
        </label>
      </fieldset>)}
      <p className="text-muted-foreground">Total weight · {rows.reduce((sum, row) => sum + row.weight, 0)} / 100%</p>
      <label className="flex items-center gap-2 font-medium">
        <input type="checkbox" checked={approved} required disabled={!validOutcomes(rows)} onChange={event => onApprove(event.target.checked)} />
        I approve these learning outcomes and weights.
      </label>
    </fieldset>
  </section>;
}
