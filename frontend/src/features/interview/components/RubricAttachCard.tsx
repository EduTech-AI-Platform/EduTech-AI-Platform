import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { interviewError, type InterviewRubricOption, type RubricSnapshot } from "../api/interview_http.api";

interface Props {
  rubric: RubricSnapshot | null;
  editable: boolean;
  load: () => Promise<InterviewRubricOption[]>;
  onAttach: (rubricId: string) => Promise<void>;
}

/** Gắn rubric loại Interview vào buổi (trước khi phỏng vấn bắt đầu). Gắn lại thì thay bản cũ. */
export function RubricAttachCard({ rubric, editable, load, onAttach }: Props) {
  const [options, setOptions] = useState<InterviewRubricOption[]>();
  const [error, setError] = useState("");
  const [choice, setChoice] = useState(rubric?.rubric ?? "");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!editable) return;
    let active = true;
    load().then(items => { if (active) setOptions(items); }).catch(reason => { if (active) setError(interviewError(reason)); });
    return () => { active = false; };
  }, [editable, load]);

  async function attach() {
    setSaving(true);
    setError("");
    try { await onAttach(choice); } catch (reason) { setError(interviewError(reason)); } finally { setSaving(false); }
  }

  return <section aria-label="Interview rubric" className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
    <h2 className="text-lg font-semibold">Interview rubric</h2>
    {rubric ? <p className="text-sm text-slate-700">Attached: <strong>{rubric.title}</strong> · Version {rubric.version} · {rubric.criteria.length} criteria. The AI grades against this copy, even if the rubric changes later.</p>
      : <p className="text-sm text-slate-600">No rubric yet. Attach an interview rubric so the AI can grade this interview when it ends.</p>}
    {editable && (options === undefined && !error ? <p role="status" className="flex items-center gap-2 text-sm text-slate-500"><LoaderCircle className="size-4 animate-spin" />Loading interview rubrics…</p>
      : options && <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-medium">Interview rubric
          <select className="rounded-md border border-slate-200 bg-[#f8f9ff] px-3 py-2 text-sm font-normal" value={choice} onChange={event => setChoice(event.target.value)}>
            <option value="">Choose a rubric…</option>
            {options.map(option => <option key={option.id} value={option.id}>{option.title} ({option.criteriaCount} criteria)</option>)}
          </select></label>
        <Button className="bg-[#1e40af] text-white hover:bg-blue-900" disabled={!choice || saving} onClick={attach}>{saving ? "Attaching…" : rubric ? "Replace rubric" : "Attach rubric"}</Button>
        {!options.length && <p className="basis-full text-xs text-slate-500">No interview rubrics yet. Create one in Rubrics with the type "Interview".</p>}
      </div>)}
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
  </section>;
}
