import { targetLevelLabel } from "../../testmanagement/utils/interview_target_levels";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { useAttachInterviewRubric, useInterviewRubric, useInterviewRubricOptions } from "../hooks/useInterviewQueries";
import type { InterviewStatus } from "../types/interview.types";

export function InterviewRubricPanel({ id, status, frozen }: { id: string; status: InterviewStatus; frozen?: boolean }) {
    const rubric = useInterviewRubric(id);
    const editable = !frozen && (status === "INVITED" || status === "READY" || (status === "REPORT_FAILED" && rubric.data === null));
    const options = useInterviewRubricOptions(editable);
    const attach = useAttachInterviewRubric(id);
    const [selected, setSelected] = useState("");
    const valid = options.data?.some((option) => option.id === selected) === true;

    return <Card>
        <CardHeader><CardTitle>Interview rubric</CardTitle></CardHeader>
        <CardContent className="space-y-3">
            {rubric.isPending && <p role="status">Loading the saved rubric...</p>}
            {rubric.isError && <p role="alert">The saved rubric could not be loaded. <button className="underline" onClick={() => void rubric.refetch()}>Try again</button></p>}
            {rubric.data && <p>{rubric.data.title} · version {rubric.data.version} · {rubric.data.criteria.length} criteria</p>}
            {rubric.data && <ul className="space-y-1 text-sm">{rubric.data.criteria.map(criterion => <li key={criterion.key}>{criterion.name} · Target: {targetLevelLabel(criterion.targetLevel)}</li>)}</ul>}
            {rubric.data === null && <p>{frozen ? "Practice only. No score will be issued." : "No rubric is attached. Attach one before requesting the report again."}</p>}
            {editable && !rubric.isPending && !rubric.isError && <div className="space-y-2">
                <label htmlFor="attach-interview-rubric" className="block text-sm font-medium">Choose an active interview rubric</label>
                <select id="attach-interview-rubric" className="w-full rounded-md border px-3 py-2 text-sm" value={selected} onChange={(event) => setSelected(event.target.value)} disabled={options.isPending || attach.isPending}>
                    <option value="">Choose a rubric</option>
                    {options.data?.map((option) => <option key={option.id} value={option.id}>{option.title} ({option.criteriaCount} criteria)</option>)}
                </select>
                {options.isError && <p role="alert">Interview rubrics could not be loaded. <button className="underline" onClick={() => void options.refetch()}>Reload rubrics</button></p>}
                {options.data?.length === 0 && <p>No active interview rubrics. <Link className="underline" to="/rubrics/create?kind=INTERVIEW">Create an interview rubric</Link>, then return here.</p>}
                <Button disabled={!valid || attach.isPending} onClick={() => attach.mutate(selected)}>{attach.isPending ? "Saving rubric..." : "Save rubric"}</Button>
            </div>}
            {rubric.data && !editable && <p className="text-sm text-muted-foreground">The saved criteria stay fixed for this interview and any report retry.</p>}
        </CardContent>
    </Card>;
}
