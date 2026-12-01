import axios from "axios";
import http from "@/shared/api/axios";
import { getDemoReviewRubricBinding } from "./review_rubric_demo.config";
import { assessmentApi } from "./assessment.api";
import type { AssessmentDTO } from "../types/assessment";
import type {
  ReviewAllocationPreview, ReviewAssignmentOptions, ReviewAssignmentPreviewGateway,
  ReviewAssessmentPreview, ReviewRubricPreview,
} from "../types/peer_review";

const BASE = "/api/v1/answer-reviews";
const config = () => ({ baseURL: import.meta.env.VITE_GRADING_API_URL || "/grading-api" });
interface ManagedAssignment {
  assignmentId: string; assessmentId: string; assessmentTitle: string;
  reviewerId: string; ownerId: string; type: "SELF" | "PEER"; anonymous: boolean;
  rubricId: string; versionNumber: number; dueAt: string | null;
  managementVersion: number; configurationVersion: number;
  progress: { status: string; totalAnswers: number; reviewedAnswers: number };
  criteria: { criterionId: string; name: string; description: string | null; maxScore: number }[];
}
interface ManagedPage { content: ManagedAssignment[]; page: number; totalPages: number }
interface RubricVersionResponse {
  rubricId: string; versionNumber: number; title: string; tenantId: number | null;
  criteria: { criterionId: string; name: string; description: string | null; maxScore: number }[];
}
interface RubricVersionPage { content: RubricVersionResponse[]; totalElements: number }
interface AllocationResponse { createdCount: number; reusedCount: number }

function message(error: unknown): Error {
  if (axios.isAxiosError<{ message?: string; errors?: Record<string, string[]> }>(error)) {
    const details = Object.entries(error.response?.data?.errors ?? {}).flatMap(([key, values]) => values.map(value => `${key}: ${value}`)).join("; ");
    return new Error(details || error.response?.data?.message || (error.response ? `Grading API returned status ${error.response.status}.` : "Unable to connect to the API. Check grading-service and the proxy."));
  }
  return error instanceof Error ? error : new Error("Unable to load review data.");
}
async function managedRows(): Promise<ManagedAssignment[]> {
  const first = await http.get<ManagedPage>(`${BASE}/management/assignments`, { ...config(), params: { page: 0, size: 100 } });
  const rows = [...first.data.content];
  for (let page = 1; page < first.data.totalPages; page += 1) {
    const next = await http.get<ManagedPage>(`${BASE}/management/assignments`, { ...config(), params: { page, size: 100 } });
    rows.push(...next.data.content);
  }
  return rows.filter(row => ["SELF", "PEER"].includes(row.type));
}
function assignment(row: ManagedAssignment): ReviewAllocationPreview {
  const learner = (id: string) => ({ id, name: id, email: "", hasSubmission: true });
  return {
    assignmentId: row.assignmentId, assessmentId: row.assessmentId, type: row.type,
    anonymous: row.anonymous, reviewer: learner(row.reviewerId), author: learner(row.ownerId),
    configurationVersion: row.configurationVersion, managementVersion: row.managementVersion,
    rubricId: row.rubricId, rubricName: `Rubric ${row.rubricId}`, versionNumber: row.versionNumber,
    dueAt: row.dueAt, answerCount: row.progress.totalAnswers, reviewedAnswers: row.progress.reviewedAnswers,
    status: row.progress.status === "OVERDUE" ? "OVERDUE" : row.progress.status as ReviewAllocationPreview["status"],
  };
}
async function options(catalog: AssessmentDTO[], rows: ManagedAssignment[]): Promise<ReviewAssignmentOptions> {
  const assessments = new Map<string, ReviewAssessmentPreview>();
  const rubrics = new Map<string, ReviewRubricPreview>();
  const assignments: ReviewAssignmentOptions["assignments"] = {};
  for (const row of rows) {
    (assignments[row.assessmentId] ??= []).push(assignment(row));
    const rubric = rubrics.get(row.rubricId) ?? { id: row.rubricId, name: `Rubric ${row.rubricId}`, versions: [] };
    if (!rubric.versions.some(version => version.number === row.versionNumber)) rubric.versions.push({ number: row.versionNumber,
      criteria: row.criteria.map(item => ({ id: item.criterionId, name: item.name, description: item.description ?? "", maxScore: item.maxScore })) });
    rubrics.set(row.rubricId, rubric);
  }
  // Reuse reads only within this load; never cache a mutable "latest" version across requests.
  const versions = new Map<string, Promise<RubricVersionPage>>();
  for (const item of catalog) {
    const assessment: ReviewAssessmentPreview = { id: item.id, title: item.title, learners: [], rubricId: null, rubricVersionNumber: null };
    assessments.set(item.id, assessment);
    try {
      // List responses omit selected questions; only the detail endpoint supplies their rubric IDs.
      const detail = await assessmentApi.getById(item.id);
      const demo = getDemoReviewRubricBinding(item.id);
      if (demo) {
        assessment.rubricBindingDemo = true;
        const existing = rows.filter(row => row.assessmentId === item.id);
        if (existing.length) {
          if (existing.every(row => row.rubricId === demo.rubricId && row.versionNumber === demo.versionNumber)) {
            assessment.rubricId = demo.rubricId;
            assessment.rubricVersionNumber = demo.versionNumber;
          } else {
            assessment.rubricBindingMessage = "The demo binding conflicts with an existing assignment rubric or version; existing snapshots are not overwritten.";
          }
          continue;
        }
        const response = await http.get<RubricVersionResponse>(`/v1/rubric/${encodeURIComponent(demo.rubricId)}/versions/${demo.versionNumber}`);
        const version = response.data;
        if (version.rubricId !== demo.rubricId || version.versionNumber !== demo.versionNumber
          || (detail.tenantId != null && version.tenantId !== detail.tenantId)) {
          assessment.rubricBindingMessage = "The demo rubric ID, version or tenant does not match the assessment. Configure a rubric in the same tenant.";
          continue;
        }
        if (!version.criteria?.length || version.criteria.some(criterion => !criterion.criterionId || !Number.isFinite(criterion.maxScore))) {
          assessment.rubricBindingMessage = "The demo rubric does not contain valid criteria.";
          continue;
        }
        assessment.rubricId = demo.rubricId;
        assessment.rubricVersionNumber = demo.versionNumber;
        const rubric = rubrics.get(demo.rubricId) ?? { id: demo.rubricId, name: version.title, versions: [] };
        rubric.name = version.title;
        if (!rubric.versions.some(candidate => candidate.number === demo.versionNumber)) rubric.versions.push({
          number: demo.versionNumber,
          criteria: version.criteria.map(criterion => ({ id: criterion.criterionId, name: criterion.name,
            description: criterion.description ?? "", maxScore: criterion.maxScore })),
        });
        rubrics.set(demo.rubricId, rubric);
        continue;
      }
      const reviewable = (detail.banks ?? []).flatMap(bank => bank.questions ?? [])
        .filter(question => question.type === "ESSAY" || question.type === "CODING");
      if (!reviewable.length) {
        assessment.rubricBindingMessage = "No essay or coding questions are selected. Check the assessment configuration and publication status.";
        continue;
      }
      const rubricIds = new Set(reviewable.map(question => question.rubricId).filter(Boolean));
      if (reviewable.some(question => !question.rubricId)) {
        assessment.rubricBindingMessage = "An essay or coding question in this assessment has no linked rubric.";
        continue;
      }
      if (rubricIds.size !== 1) {
        assessment.rubricBindingMessage = "Assessment questions use different rubrics; the review creation API currently accepts one rubric per submission.";
        continue;
      }
      const rubricId = reviewable[0].rubricId!;
      const existing = rows.filter(row => row.assessmentId === item.id);
      const binding = existing[0];
      if (binding) {
        if (!existing.every(row => row.rubricId === rubricId && row.versionNumber === binding.versionNumber)) {
          assessment.rubricBindingMessage = "The assessment rubric does not match, or existing assignments use different versions. Verify the configuration before creating more reviews.";
          continue;
        }
        // Existing assignments retain their immutable snapshot, never replace it with current rubric content.
        assessment.rubricId = rubricId;
        assessment.rubricVersionNumber = binding.versionNumber;
        continue;
      }
      let request = versions.get(rubricId);
      if (!request) {
        request = http.get<RubricVersionPage>(`/v1/rubric/${encodeURIComponent(rubricId)}/versions`, {
          params: { page: 0, size: 2, sort: "versionNumber,desc" },
        }).then(response => response.data);
        versions.set(rubricId, request);
      }
      const history = await request;
      if (history.totalElements !== 1 || history.content.length !== 1) {
        assessment.rubricBindingMessage = history.totalElements === 0
          ? "The linked rubric has no reviewable version."
          : "The linked rubric has multiple versions, but the assessment does not specify one; the latest version is not selected automatically.";
        continue;
      }
      const version = history.content[0];
      if (version.rubricId !== rubricId || !Number.isInteger(version.versionNumber) || version.versionNumber < 1
        || (detail.tenantId != null && version.tenantId !== detail.tenantId)) {
        assessment.rubricBindingMessage = "The returned rubric version does not match the assessment rubric or tenant.";
        continue;
      }
      if (!version.criteria?.length || version.criteria.some(criterion => !criterion.criterionId || !Number.isFinite(criterion.maxScore))) {
        assessment.rubricBindingMessage = "The rubric version does not contain valid criteria.";
        continue;
      }
      assessment.rubricId = rubricId;
      assessment.rubricVersionNumber = version.versionNumber;
      const rubric = rubrics.get(rubricId) ?? { id: rubricId, name: version.title, versions: [] };
      rubric.name = version.title;
      if (!rubric.versions.some(candidate => candidate.number === version.versionNumber)) rubric.versions.push({
        number: version.versionNumber,
        criteria: version.criteria.map(criterion => ({ id: criterion.criterionId, name: criterion.name,
          description: criterion.description ?? "", maxScore: criterion.maxScore })),
      });
      rubrics.set(rubricId, rubric);
    } catch (error) {
      assessment.rubricBindingMessage = `Unable to load assessment/rubric configuration: ${message(error).message}`;
    }
  }
  for (const row of rows) {
    if (!assessments.has(row.assessmentId)) assessments.set(row.assessmentId, {
      id: row.assessmentId, title: row.assessmentTitle, learners: [], rubricId: null, rubricVersionNumber: null,
      rubricBindingMessage: "This assessment is no longer in the accessible catalog. Existing assignments can be managed, but new ones cannot be created." });
  }
  return { assessments: [...assessments.values()], rubrics: [...rubrics.values()], assignments };
}

/** HTTP only. No demo fallback, user IDs/tenant headers or implicit retries of writes. */
export function createReviewAssignmentHttpGateway(): ReviewAssignmentPreviewGateway {
  async function readAfterWrite(assessmentId: string, type?: "SELF" | "PEER") {
    try { return (await managedRows()).filter(row => row.assessmentId === assessmentId && (!type || row.type === type)).map(assignment); }
    catch { throw new Error("The backend accepted the operation, but results could not be reloaded. Refresh the data before continuing."); }
  }
  return {
    load: async () => {
      try {
        const [catalog, rows] = await Promise.all([assessmentApi.getAllForFilters({}), managedRows()]);
        return await options(catalog, rows);
      } catch (error) { throw message(error); }
    },
    allocate: async input => {
      try {
        const response = await http.post<AllocationResponse>(`${BASE}/assignments`, {
          assessmentId: input.assessmentId, rubricId: input.rubricId, versionNumber: input.versionNumber,
          anonymous: input.type === "PEER" && !!input.anonymous, dueAt: input.dueAt,
        }, { ...config(), params: { type: input.type ?? "PEER" } });
        const assignments = await readAfterWrite(input.assessmentId);
        return { ...response.data, assessmentId: input.assessmentId, type: input.type ?? "PEER", assignments,
          excludedLearners: [], excludedLearnersKnown: false };
      } catch (error) { throw message(error); }
    },
    updateDeadline: async input => {
      try {
        await http.patch(`${BASE}/assessments/${encodeURIComponent(input.assessmentId)}/assignments`, {
          expectedVersion: input.expectedVersion, dueAt: input.dueAt,
        }, { ...config(), params: { type: input.type } });
        return await readAfterWrite(input.assessmentId, input.type);
      } catch (error) { throw message(error); }
    },
    cancel: async (assessmentId, type, expectedVersion) => {
      try {
        await http.delete(`${BASE}/assessments/${encodeURIComponent(assessmentId)}/assignments`, {
          ...config(), params: { type, expectedVersion },
        });
        return await readAfterWrite(assessmentId, type);
      } catch (error) { throw message(error); }
    },
  };
}
