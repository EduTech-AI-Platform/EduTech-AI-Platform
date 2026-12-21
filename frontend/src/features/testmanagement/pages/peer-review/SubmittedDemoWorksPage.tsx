import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import http from "@/shared/api/axios";
import { Button } from "@/shared/components/ui/button";
import type { ReviewScoreBatch, ReviewScoringForm, ReviewScoringPreviewGateway } from "../../types/review_scoring";
import { ReviewStitchLayout } from "../../components/peer-review/ReviewStitchLayout";
import { ReviewDetailContent } from "./ReviewDetailPage";

interface SubmittedWork {
  attemptId: string;
  assessmentId: string;
  assessmentTitle: string;
  candidateName: string;
  status: string;
  submittedAt: string;
  answers: { answerId: string; questionOrder: number; questionContent: string; answerContent: string }[];
}
interface Payload {
  submissions: SubmittedWork[];
  criteria: { criterionId: string; name: string; description: string | null; maxScore: number | null }[];
}

function submittedGateway(work: SubmittedWork, payload: Payload): ReviewScoringPreviewGateway {
  const form: ReviewScoringForm = {
    assignment: {
      id: work.attemptId, code: work.attemptId, type: "INSTRUCTOR", assessmentTitle: work.assessmentTitle,
      authorDisplayName: work.candidateName, anonymous: false, dueAt: null, status: "ASSIGNED", reviewedAnswers: 0, rubricVersion: 1,
      answers: [...work.answers].sort((a,b) => a.questionOrder-b.questionOrder).map(answer => ({
        id: answer.answerId, type: "ESSAY", questionContent: answer.questionContent, answerContent: answer.answerContent ?? "", language: null,
        rubric: { versionNumber: 1, criteria: payload.criteria.map(item => ({ id: item.criterionId, name: item.name, description: item.description ?? "", maxScore: item.maxScore ?? 0 })) },
      })),
    }, results: [], submittedAt: null, canSubmit: true,
  };
  return {
    load: async () => ({ learnerName: "", courseName: "", assignments: [form.assignment] }),
    getForm: async () => form,
    proposeAi: async () => {
      try {
        const result = (await http.post<{ attemptId: string; model: string; review: ReviewScoreBatch }>(
          `/grading-api/api/v1/dev/exm012/submissions/${encodeURIComponent(work.attemptId)}/ai-proposals`, {}, { timeout: 55000 })).data;
        if (result.attemptId !== work.attemptId) throw new Error("AI returned a different submission.");
        return { review: result.review };
      } catch (error) {
        if (axios.isAxiosError<{ message?: string }>(error)) throw new Error(error.response?.data?.message ?? "Unable to reach Gemini. Check Grading Service and the local-demo configuration.");
        throw error;
      }
    },
    submit: async () => { throw new Error("This demo has no official grade storage."); },
  };
}

export default function SubmittedDemoWorksPage() {
  const [activeId, setActiveId] = useState<string>();
  const query = useQuery({
    queryKey: ["exm012-submitted-demo-works"], retry: false,
    queryFn: async () => (await axios.get<Payload>("/api/v1/dev/exm012/submissions")).data,
  });
  const work = query.data?.submissions.find(item => item.attemptId === activeId) ?? query.data?.submissions[0];
  return <ReviewStitchLayout><section className="mx-auto max-w-[1440px] space-y-4 py-4">
    <div className="flex flex-wrap items-center gap-3" aria-label="Select submitted work">{query.data?.submissions.map(item => <Button key={item.attemptId} variant={item.attemptId === work?.attemptId ? "default" : "outline"} onClick={() => setActiveId(item.attemptId)}>{item.candidateName} · {item.status}</Button>)}</div>
    {query.isPending && <p role="status">Loading submitted work…</p>}
    {query.isError && <div role="alert" className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-4 text-red-950"><p>Unable to load submitted work.</p><p>Assessment must run with the dev profile and app.review.demo-submissions.enabled=true.</p><Button variant="outline" onClick={() => void query.refetch()}>Retry</Button></div>}
    {query.data?.submissions.length === 0 && <p>No submitted demo work was found.</p>}
    {query.data?.submissions.map(item => <div key={item.attemptId} hidden={item.attemptId !== work?.attemptId}>
      <ReviewDetailContent assignmentId={item.attemptId} gateway={submittedGateway(item,query.data!)} live submissionAvailable={false} showUnavailableApproval backLabel="Select submitted work" onBack={() => document.querySelector('[aria-label="Select submitted work"]')?.scrollIntoView({ behavior: "smooth" })} />
    </div>)}
  </section></ReviewStitchLayout>;
}
