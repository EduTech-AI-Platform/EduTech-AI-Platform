import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { createInstructorReviewGateway, loadInstructorQueue } from "../../api/instructor_review_http.api";
import { ReviewDetailContent } from "./ReviewDetailPage";
export default function InstructorReviewsPage() {
  const { assignmentId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedReturn = searchParams.get("returnTo");
  const fromCandidates = !!requestedReturn && /^\/candidates\/[\w-]+\/[\w-]+$/.test(requestedReturn);
  const backPath = fromCandidates || requestedReturn === "/peer-reviews/assignments" || requestedReturn?.startsWith("/peer-reviews/assignments?")
    ? requestedReturn! : "/peer-reviews/assignments";
  const [reason, setReason] = useState("");
  const gateway = useMemo(() => createInstructorReviewGateway(), []);
  const queue = useQuery({ queryKey: ["instructor-reviews"], queryFn: loadInstructorQueue, retry: false, enabled: !assignmentId });
  return <MainLayout pathName={{ "peer-reviews": "Peer review", instructor: "Instructor grading and approvals", ...(assignmentId ? { [assignmentId]: "Check review" } : {}) }}>{assignmentId ? <div className="review-stitch-shell review-app-shell min-w-0 flex-1 bg-[#f8f9ff] text-[#0b1c30]">
    <ReviewDetailContent key={assignmentId} assignmentId={assignmentId} live gateway={gateway} approvalReason={reason} onApprovalReasonChange={setReason} backLabel={fromCandidates ? "Back to candidates" : "Back to review management"} onBack={() => navigate(backPath)} />
  </div> : <section className="mx-auto mt-4 max-w-6xl space-y-4 rounded-lg bg-background p-6"><h1 className="text-2xl font-semibold">Instructor grading and approvals</h1><p>Grade assigned submissions directly and check completed student reviews before they can be used.</p>
    <Button variant="outline" onClick={() => void queue.refetch()} disabled={queue.isFetching}>Refresh</Button>
    {queue.isPending && <p role="status">Loading instructor assignments…</p>}
    {queue.isError && <p role="alert">{queue.error.message}</p>}
    {queue.data?.length === 0 && <p>No assignments in your teaching scope.</p>}
    {queue.data?.map(row => <article key={row.assignmentId} className="flex flex-wrap items-center justify-between gap-3 border-b py-4"><div><h2 className="font-semibold">{row.assessmentTitle}</h2><p className="text-sm">{row.type} · {row.progress.status} · Approval: {row.approvalStatus}</p></div><Link className="rounded-md border px-4 py-2 text-sm" to={`/peer-reviews/instructor/${encodeURIComponent(row.assignmentId)}`}>{row.type === "INSTRUCTOR" ? "Open grading" : "Check review"}</Link></article>)}
  </section>}</MainLayout>;
}
