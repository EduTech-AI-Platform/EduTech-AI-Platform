import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { examPolicyApi } from "../api/exam-policy.api";
import type { PolicyRule } from "../types/exam-policy";
import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { getAssessmentErrorMessage } from "../utils/assessment.utils";
import { policyRuleErrors } from "../utils/exam-policy.utils";

const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";

export function PolicyScoringFields({ departmentId, config, onChange }: {
  departmentId?: number; config: PolicyRule["config"]; onChange: (config: PolicyRule["config"]) => void;
}) {
  const [rubricPage, setRubricPage] = useState(0);
  const [versionPage, setVersionPage] = useState(0);
  const id = typeof config?.rubricId === "string" ? config.rubricId : "";
  const number = typeof config?.versionNumber === "number" ? config.versionNumber : 0;
  const rubrics = useQuery({ queryKey: ["policy-rubrics", departmentId, rubricPage], queryFn: () => examPolicyApi.getRubrics(departmentId!, rubricPage), enabled: departmentId != null && Number.isSafeInteger(departmentId) });
  const versions = useQuery({ queryKey: ["policy-rubric-versions", id, versionPage], queryFn: () => examPolicyApi.getRubricVersions(id, versionPage), enabled: !!id });
  const detail = useQuery({ queryKey: ["policy-rubric-version", id, number], queryFn: () => examPolicyApi.getRubricVersion(id, number), enabled: !!id && number > 0 });
  const error = rubrics.error || versions.error || detail.error;
  const errors = policyRuleErrors({ type: "SCORING", config });
  const options = rubrics.data?.content.filter((rubric) => rubric.departmentId === departmentId && rubric.isActive && !rubric.deletedAt) ?? [];
  return <div className="space-y-3">
    <p className="text-xs text-muted-foreground">Choose a fixed rubric version. Later rubric edits will not change this configuration.</p>
    <div className="grid gap-2"><Label className="font-normal" htmlFor="scoring-rubric">Rubric</Label>
      <select id="scoring-rubric" className={selectClass} required value={id} aria-invalid={!!errors.rubricId} aria-describedby={errors.rubricId ? "scoring-rubric-error" : undefined} onChange={(event) => { setVersionPage(0); onChange({ rubricId: event.target.value, versionNumber: null }); }}>
        <option value="">Select a rubric in this tenant</option>
        {id && !options.some((rubric) => rubric.id === id) && <option value={id}>{detail.data?.title ?? "Selected rubric"} (selected)</option>}
        {options.map((rubric) => <option key={rubric.id} value={rubric.id}>{rubric.title}</option>)}
      </select>
      {errors.rubricId && <p id="scoring-rubric-error" role="alert" className="text-sm text-destructive">{errors.rubricId}</p>}
      <div className="flex items-center gap-2 text-xs"><Button type="button" size="sm" variant="outline" disabled={!rubricPage || rubrics.isFetching} onClick={() => setRubricPage(rubricPage - 1)}>Previous rubrics</Button>
        <span>Page {rubricPage + 1}</span><Button type="button" size="sm" variant="outline" disabled={!rubrics.data || rubricPage + 1 >= rubrics.data.totalPages || rubrics.isFetching} onClick={() => setRubricPage(rubricPage + 1)}>Next rubrics</Button></div>
    </div>
    <div className="grid gap-2"><Label className="font-normal" htmlFor="scoring-version">Rubric version</Label>
      <select id="scoring-version" className={selectClass} required disabled={!id} value={number || ""} aria-invalid={!!errors.versionNumber} aria-describedby={errors.versionNumber ? "scoring-version-error" : undefined} onChange={(event) => onChange({ rubricId: id, versionNumber: Number(event.target.value) })}>
        <option value="">Select a version</option>
        {number > 0 && !versions.data?.content.some((version) => version.versionNumber === number) && <option value={number}>Version {number} (selected)</option>}
        {versions.data?.content.filter((version) => version.departmentId === departmentId).map((version) => <option key={version.id} value={version.versionNumber}>Version {version.versionNumber} · {version.title}</option>)}
      </select>
      {errors.versionNumber && <p id="scoring-version-error" role="alert" className="text-sm text-destructive">{errors.versionNumber}</p>}
      <div className="flex items-center gap-2 text-xs"><Button type="button" size="sm" variant="outline" disabled={!versionPage || versions.isFetching} onClick={() => setVersionPage(versionPage - 1)}>Previous versions</Button>
        <span>Page {versionPage + 1}</span><Button type="button" size="sm" variant="outline" disabled={!versions.data || versionPage + 1 >= versions.data.totalPages || versions.isFetching} onClick={() => setVersionPage(versionPage + 1)}>Next versions</Button></div>
    </div>
    {(rubrics.isFetching || versions.isFetching || detail.isFetching) && <p className="text-xs text-muted-foreground">Loading rubric...</p>}
    {error && <div role="alert"><p className="text-sm text-destructive">{getAssessmentErrorMessage(error, "Unable to load the rubric.")}</p><Button type="button" variant="outline" size="sm" onClick={() => { if (rubrics.isError) void rubrics.refetch(); if (versions.isError) void versions.refetch(); if (detail.isError) void detail.refetch(); }}>Retry</Button></div>}
    {detail.data && detail.data.departmentId === departmentId && <ul className="space-y-1 text-sm">{detail.data.criteria.map((criterion, index) => <li key={index}>{criterion.name}: {criterion.maxScore} points</li>)}</ul>}
  </div>;
}
