import { mapLevelsFromApi, type RubricLevelDTO } from "../utils/rubric_levels";
import axios from "axios";
import http from "@/shared/api/axios";
import { store } from "@/shared/auth/store/store";
import type { AssignedReviewPreview } from "../types/assigned_review";
import type { ReviewScoringForm, ReviewScoringPreviewGateway } from "../types/review_scoring";

const BASE = "/api/v1/answer-reviews";
const config = () => ({ baseURL: import.meta.env.VITE_GRADING_API_URL || "/grading-api" });
interface Progress { status: string; totalAnswers: number; reviewedAnswers: number }
interface ListItem { assignmentId: string; assessmentTitle?: string; type: "SELF" | "PEER" | "INSTRUCTOR"; dueAt: string | null; progress: Progress }
export interface ApiForm {
  approvedScore?: import("../types/review_scoring").ReviewScoreSummary;
  approval?: { status: string; reason: string | null; effectiveResults: ApiResult[] };
  assignmentId: string; assessmentTitle: string | null; anonymous: boolean; type: "SELF" | "PEER" | "INSTRUCTOR";
  dueAt: string | null; versionNumber: number | null; progress: Progress; reviewRequestIds?: Record<string, string>;
  answers: { answerId: string; questionOrder: number; answerType: string; questionContent: string; answerContent: string; language: string | null; reviewable: boolean; scoringWeight?: { points: number; multiplier: number } | null;
    rubric: null | { canSubmit: boolean; criteria: { criterionId: string; name: string; description: string | null; maxScore: number; levels?: RubricLevelDTO[] | null; displayOrder: number }[] } }[];
}
export interface ApiResult { answerId: string; totalScore: number | null; submittedAt: string; criteria: { criterionId: string; score: number | null; comment: string | null }[] }
export function reviewApiError(error: unknown): Error {
  if (axios.isAxiosError<{ message?: string; errors?: Record<string, string[]> }>(error)) {
    const body = error.response?.data;
    const details = Object.entries(body?.errors ?? {}).flatMap(([key, messages]) => messages.map(message => `${key}: ${message}`)).join("; ");
    return new Error(details || body?.message || "Unable to connect to the review API. Check grading-service and access permissions.");
  }
  return error instanceof Error ? error : new Error("Unable to load the review.");
}
export function assignment(form: ApiForm): AssignedReviewPreview {
  const status = form.progress.status;
  return { id: form.assignmentId, code: form.assignmentId, type: form.type,
    assessmentTitle: form.assessmentTitle ?? "Assigned submission", anonymous: form.anonymous,
    authorDisplayName: form.type === "SELF" ? "Your work" : form.anonymous ? "Peer (Anonymous)" : "Assigned author",
    dueAt: form.dueAt ?? null, status: status === "CANCELLED" || status === "SUBMITTED" || status === "PARTIALLY_SUBMITTED" ? status : "ASSIGNED",
    reviewedAnswers: form.progress.reviewedAnswers, rubricVersion: form.versionNumber ?? null,
    answers: form.answers.filter(answer => answer.reviewable).map(answer => {
      if (!answer.rubric || (answer.answerType !== "ESSAY" && answer.answerType !== "CODING")) throw new Error("The API has not provided a valid rubric for this question.");
      return { id: answer.answerId, type: answer.answerType, questionContent: answer.questionContent, answerContent: answer.answerContent,
        language: answer.language, scoringWeight: answer.scoringWeight, rubric: { versionNumber: form.versionNumber ?? null,
          criteria: [...answer.rubric.criteria].sort((a, b) => a.displayOrder - b.displayOrder).map(criterion => ({ id: criterion.criterionId, name: criterion.name, description: criterion.description ?? "", maxScore: criterion.maxScore, levels: mapLevelsFromApi(criterion.levels) })) } };
    }),
    readonlyAnswers: form.answers.filter(answer => !answer.reviewable).map(answer => ({ id: answer.answerId, questionContent: answer.questionContent, answerContent: answer.answerContent })),
  };
}
export function createLearnerReviewHttpGateway(): ReviewScoringPreviewGateway {
  async function form(id: string): Promise<ApiForm> {
    return (await http.get<ApiForm>(`${BASE}/assignments/${encodeURIComponent(id)}/form`, config())).data;
  }
  async function getForm(id: string): Promise<ReviewScoringForm> {
    try {
      const data = await form(id);
      // Legacy single-Answer assignments are read-only and do not support the results endpoint.
      const legacy = data.progress.status === "LEGACY_READ_ONLY";
      const saved = legacy ? [] : (await http.get<ApiResult[]>(`${BASE}/assignments/${encodeURIComponent(id)}/reviews`, config())).data;
      if (saved.some(result => result.totalScore === null || result.criteria.some(criterion => criterion.score === null)))
        throw new Error("Historical results contain missing scores. Verification is required; missing scores are not treated as zero.");
      const mapped = assignment(data);
      const hasMissingRequestId = saved.some(result => !data.reviewRequestIds?.[result.answerId]);
      return { assignment: mapped, approvedScore: data.approvedScore, results: saved.map(result => ({ answerId: result.answerId,
        requestId: data.reviewRequestIds?.[result.answerId] ?? "", totalScore: result.totalScore!,
        criteria: result.criteria.map(criterion => ({ criterionId: criterion.criterionId, score: criterion.score!, comment: criterion.comment })) })),
        approval: data.approval ? { status: data.approval.status, reason: data.approval.reason,
          effectiveResults: data.approval.effectiveResults.map(item => ({ answerId: item.answerId, requestId: "", totalScore: item.totalScore!,
            criteria: item.criteria.map(criterion => ({ ...criterion, score: criterion.score! })) })) } : undefined,
        submittedAt: saved.length ? saved.map(result => result.submittedAt).sort().at(-1) ?? null : null,
        canSubmit: !legacy && !hasMissingRequestId && data.progress.status !== "CANCELLED" && data.progress.status !== "SUBMITTED"
          && data.answers.filter(answer => answer.reviewable).every(answer => saved.some(result => result.answerId === answer.answerId) || answer.rubric?.canSubmit === true),
      };
    } catch (error) { throw reviewApiError(error); }
  }
  return {
    load: async () => {
      try {
        const first = await http.get<{ content: ListItem[]; totalPages: number }>(`${BASE}/assignments`, { ...config(), params: { page: 0, size: 100 } });
        const rows = [...first.data.content];
        for (let page = 1; page < first.data.totalPages; page++) {
          const next = await http.get<{ content: ListItem[] }>(`${BASE}/assignments`, { ...config(), params: { page, size: 100 } });
          rows.push(...next.data.content);
        }
        // Fetch rubric/content only through the learner-scoped form endpoint; never use manager data.
        const assignments: AssignedReviewPreview[] = [];
        // Bound concurrency so Auth/Grading are not flooded when a learner has many reviews.
        for (let index = 0; index < rows.length; index += 3) {
          const batch = rows.slice(index, index + 3);
          assignments.push(...await Promise.all(batch.map(async row => assignment(await form(row.assignmentId)))));
        }
        const auth = store.getState().auth;
        return { learnerName: [auth.firstName, auth.lastName].filter(Boolean).join(" ") || "Student", courseName: "Assigned by the system", assignments };
      } catch (error) { throw reviewApiError(error); }
    },
    getForm,
    submit: async (id, batch) => {
      try { await http.post(`${BASE}/assignments/${encodeURIComponent(id)}/reviews/batch`, batch, config()); }
      catch (error) { throw reviewApiError(error); }
      try { return await getForm(id); }
      catch { throw new Error("The review was submitted, but the results could not be reloaded. Reopen it to check before submitting again."); }
    },
  };
}
