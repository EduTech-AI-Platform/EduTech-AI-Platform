import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { ReviewStitchLayout } from "../../components/peer-review/ReviewStitchLayout";
import { createInstructorReviewGateway, loadInstructorQueue } from "../../api/instructor_review_http.api";
import { ReviewDetailContent } from "./ReviewDetailPage";
export default function InstructorReviewsPage() {
  const { assignmentId } = useParams();
  const navigate = useNavigate();
  const [reason, setReason] = useState("");
  const gateway = useMemo(() => createInstructorReviewGateway(), []);
  const queue = useQuery({ queryKey: ["instructor-reviews"], queryFn: loadInstructorQueue, retry: false, enabled: !assignmentId });
  return <ReviewStitchLayout>{assignmentId ? <>
    <section className="mx-auto mt-4 max-w-[1440px] space-y-2 rounded-lg border bg-background p-4"><Label htmlFor="approval-reason">Approval / correction reason</Label><Input id="approval-reason" maxLength={2000} value={reason} onChange={event => setReason(event.target.value)} placeholder="Required when approving a student review" /><p className="text-sm text-muted-foreground">Original student scores are retained. Instructor corrections become effective only after approval. Direct instructor grading does not require this field.</p></section>
    <ReviewDetailContent key={assignmentId} assignmentId={assignmentId} live gateway={gateway} approvalReason={reason} backLabel="Back to instructor queue" onBack={() => navigate("/peer-reviews/instructor")} />
  </> : <section className="mx-auto mt-4 max-w-6xl space-y-4 rounded-lg bg-background p-6"><h1 className="text-2xl font-semibold">Instructor grading and approvals</h1><p>Grade assigned submissions directly and check completed student reviews before they can be used.</p>
    <Button variant="outline" onClick={() => void queue.refetch()} disabled={queue.isFetching}>Refresh</Button>
    {queue.isPending && <p role="status">Loading instructor assignments…</p>}
    {queue.isError && <p role="alert">{queue.error.message}</p>}
    {queue.data?.length === 0 && <p>No assignments in your teaching scope.</p>}
    {queue.data?.map(row => <article key={row.assignmentId} className="flex flex-wrap items-center justify-between gap-3 border-b py-4"><div><h2 className="font-semibold">{row.assessmentTitle}</h2><p className="text-sm">{row.type} · {row.progress.status} · Approval: {row.approvalStatus}</p></div><Link className="rounded-md border px-4 py-2 text-sm" to={`/peer-reviews/instructor/${encodeURIComponent(row.assignmentId)}`}>{row.type === "INSTRUCTOR" ? "Open grading" : "Check review"}</Link></article>)}
  </section>}</ReviewStitchLayout>;
}
