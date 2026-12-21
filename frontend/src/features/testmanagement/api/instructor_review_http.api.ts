import http from "@/shared/api/axios";
import { assignment, createLearnerReviewHttpGateway, reviewApiError } from "./learner_review_http.api";
import type { ApiForm, ApiResult } from "./learner_review_http.api";
import type { ReviewScoringPreviewGateway } from "../types/review_scoring";
export interface InstructorQueueItem { assignmentId: string; assessmentTitle: string; type: "SELF" | "PEER" | "INSTRUCTOR";
  progress: { status: string; totalAnswers: number; reviewedAnswers: number }; approvalStatus: string }
const BASE = "/api/v1/answer-reviews";
const config = () => ({ baseURL: import.meta.env.VITE_GRADING_API_URL || "/grading-api" });
export async function loadInstructorQueue() {
  const rows: InstructorQueueItem[] = [];
  for (let page = 0; ; page++) {
    const response = await http.get<InstructorQueueItem[]>(`${BASE}/instructor/assignments`, { ...config(), params: { page, size: 100 } });
    rows.push(...response.data);
    if (response.data.length < 100) return rows;
  }
}
export function createInstructorReviewGateway(): ReviewScoringPreviewGateway {
  const learner = createLearnerReviewHttpGateway();
  let version: number | undefined;
  let direct = false;
  async function getForm(id: string) {
    try {
      const response = await http.get<{ form: ApiForm; results: ApiResult[]; managementVersion: number; canApprove: boolean }>(`${BASE}/instructor/assignments/${encodeURIComponent(id)}`, config());
      const data = response.data;
      direct = data.form.type === "INSTRUCTOR";
      if (direct) return learner.getForm(id);
      version = data.managementVersion;
      if (data.results.some(answer => answer.totalScore === null || answer.criteria.some(criterion => criterion.score === null)))
        throw new Error("Historical results contain missing scores and cannot be approved.");
      const studentResults = data.results.map(answer => ({ answerId: answer.answerId, requestId: data.form.reviewRequestIds?.[answer.answerId] ?? "",
        totalScore: answer.totalScore!, criteria: answer.criteria.map(criterion => ({ ...criterion, score: criterion.score! })) }));
      const approvedResults = data.form.approval?.status === "APPROVED" ? data.form.approval.effectiveResults : undefined;
      return { assignment: assignment(data.form), approvedScore: data.form.approvedScore, submittedAt: null, moderation: true, editableResults: data.canApprove,
        canSubmit: data.canApprove, approval: data.form.approval ? { status: data.form.approval.status, reason: data.form.approval.reason,
          effectiveResults: data.form.approval.effectiveResults.map(answer => ({ answerId: answer.answerId, requestId: "", totalScore: answer.totalScore!, criteria: answer.criteria.map(item => ({ ...item, score: item.score! })) })) } : undefined,
        studentResults,
        results: approvedResults ? approvedResults.map(answer => ({ answerId: answer.answerId, requestId: "", totalScore: answer.totalScore!,
          criteria: answer.criteria.map(criterion => ({ ...criterion, score: criterion.score! })) })) : [] };
    } catch (error) { throw reviewApiError(error); }
  }
  return { load: learner.load, getForm,
    proposeAi: async (id, requestId, excludedCriteria = {}, excludedAnswerIds = []) => {
      const route = direct ? `${BASE}/assignments/${encodeURIComponent(id)}/ai-proposals` : `${BASE}/instructor/assignments/${encodeURIComponent(id)}/ai-proposals`;
      try { return (await http.post(route, { requestId, ...(excludedAnswerIds.length ? { excludedAnswerIds } : {}), ...(Object.keys(excludedCriteria).length ? { excludedCriteria } : {}) }, config())).data; }
      catch (error) { throw reviewApiError(error); }
    },
    submit: async (id, batch) => {
      if (direct) return learner.submit(id, batch);
      const { approvalReason, sendEmail = false, testRecipientEmail, ...review } = batch;
      if (version === undefined || !approvalReason?.trim()) throw new Error("An approval or correction reason is required.");
      try { await http.post(`${BASE}/instructor/assignments/${encodeURIComponent(id)}/approval`, {
        expectedVersion: version, reason: approvalReason.trim(), review, aiDraftId: batch.aiDraftId, sendEmail, ...(sendEmail && testRecipientEmail ? { testRecipientEmail } : {}),
      }, config()); } catch (error) { throw reviewApiError(error); }
      try { return await getForm(id); } catch { throw new Error("Approval was saved, but the result could not be reloaded. Reopen this review to verify it."); }
    },
  };
}
