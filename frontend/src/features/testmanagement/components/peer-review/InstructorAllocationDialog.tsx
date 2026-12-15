import { useReviewConfiguration } from "../../hooks/useReviewConfiguration";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import http from "@/shared/api/axios";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { Input } from "@/shared/components/ui/input";
import { reviewApiError } from "../../api/learner_review_http.api";
import type { ReviewAssignmentOptions, ReviewConfigurationSource } from "../../types/peer_review";
export function InstructorAllocationDialog({ options: initialOptions, configurationSource, onClose }: { options: ReviewAssignmentOptions; configurationSource?: ReviewConfigurationSource; onClose: () => void }) {
  const [selection, setSelected] = useState(initialOptions.assessments[0]?.id ?? "");
  const configuration = useReviewConfiguration(initialOptions, configurationSource, selection);
  const { options, assessmentId: selected } = configuration;
  const [due, setDue] = useState("");
  const assessment = options.assessments.find(item => item.id === selected);
  const create = useMutation({ mutationFn: async () => {
    if (!configuration.ready || !assessment?.rubricId || !assessment.rubricVersionNumber) throw new Error("A verified rubric binding is required.");
    if (due && Date.parse(due) <= Date.now()) throw new Error("Deadline must be in the future.");
    try { return (await http.post<{ createdCount: number; reusedCount: number }>("/api/v1/answer-reviews/assignments", {
      assessmentId: selected, rubricId: assessment.rubricId, versionNumber: assessment.rubricVersionNumber, anonymous: false,
      dueAt: due ? new Date(due).toISOString() : null,
    }, { baseURL: import.meta.env.VITE_GRADING_API_URL || "/grading-api", params: { type: "INSTRUCTOR" } })).data; }
    catch (error) { throw reviewApiError(error); }
  }, retry: false });
  return <Dialog open onOpenChange={open => { if (!open && !create.isPending) onClose(); }}><DialogContent><DialogHeader><DialogTitle>Assign instructor grading</DialogTitle></DialogHeader>
    <Label htmlFor="instructor-assessment">Assessment</Label><select id="instructor-assessment" className="h-11 rounded-md border bg-background px-3" value={selected} disabled={create.isPending} onChange={event => { setSelected(event.target.value); create.reset(); }}>{options.assessments.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select>
    <p className="text-sm">Submissions are assigned to the responsible instructor supplied by the server. Rubric version: {assessment?.rubricVersionNumber ?? "unavailable"}.</p>
    {assessment?.rubricBindingDemo && <p className="text-sm">This assessment uses the explicitly configured development rubric binding.</p>}
    {assessment?.rubricBindingMessage && <p role="alert">{assessment.rubricBindingMessage}</p>}
    {configuration.pending && <p role="status">Loading review configuration...</p>}
    {configuration.error && <div role="alert">{configuration.error.message}<Button variant="outline" onClick={configuration.retry}>Retry</Button></div>}
    <Label htmlFor="instructor-due">Deadline (optional)</Label><Input id="instructor-due" type="datetime-local" value={due} disabled={create.isPending} onChange={event => setDue(event.target.value)} />
    {create.isError && <p role="alert">{create.error.message}</p>}{create.isSuccess && <p role="status">Created {create.data.createdCount}; reused {create.data.reusedCount}. The instructor can open the grading queue.</p>}
    <Button disabled={create.isPending || !configuration.ready || !assessment?.rubricId || !assessment.rubricVersionNumber} onClick={() => create.mutate()}>Assign to responsible instructor</Button>
    <Button variant="outline" disabled={create.isPending} onClick={onClose}>Close</Button>
  </DialogContent></Dialog>;
}
