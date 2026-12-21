import { mapLevelsFromApi, type RubricLevelDTO } from "../utils/rubric_levels";
import axios from "axios";
import http from "@/shared/api/axios";
import { getDemoReviewRubricBinding } from "./review_rubric_demo.config";
import { candidateHubApi } from "./candidateHub.api";
import { assessmentApi } from "./assessment.api";
import type { AssessmentDTO } from "../types/assessment";
import type {
  ReviewAllocationPreview, ReviewAssignmentOptions, ReviewAssignmentPreviewGateway,
  ReviewAssessmentPreview, ReviewRubricPreview,
} from "../types/peer_review";

const BASE = "/api/v1/answer-reviews";
const config = () => ({ baseURL: import.meta.env.VITE_GRADING_API_URL || "/grading-api" });
interface ManagedAssignment {
  opensAt?: string | null;
  candidateGroupId?: string | null;
  sessionName?: string | null;
  assignmentId: string; assessmentId: string; assessmentTitle: string;
  reviewerId: string; ownerId: string; type: "SELF" | "PEER" | "INSTRUCTOR"; anonymous: boolean;
  rubricId: string; versionNumber: number; dueAt: string | null;
  managementVersion: number; configurationVersion: number; roundNumber?: number;
  progress: { status: string; totalAnswers: number; reviewedAnswers: number };
  submissionId?: string | null;
  criteria: { criterionId: string; name: string; description: string | null; maxScore: number; levels?: RubricLevelDTO[] | null }[];
}
interface ManagedPage { content: ManagedAssignment[]; page: number; totalPages: number }
interface RubricVersionResponse {
  rubricId: string; versionNumber: number; title: string; departmentId: number | null;
  criteria: { criterionId: string; name: string; description: string | null; maxScore: number; levels?: RubricLevelDTO[] | null }[];
}
interface RubricVersionPage { content: RubricVersionResponse[]; totalElements: number }
interface AllocationResponse {
  createdCount: number; reusedCount: number;
  assignments?: { assignmentId: string; submissionId: string; type: string }[];
}

function message(error: unknown): Error {
  if (axios.isAxiosError<{ message?: string; errors?: Record<string, string[]> }>(error)) {
    if (error.response?.status === 409 && error.response.data?.message?.startsWith("Existing submission assignment differs")) {
      return new Error("A review request already exists with different settings or submitted work. Open Manage reviews to view it or update its schedule. Existing reviews have been kept.");
    }
    const details = Object.entries(error.response?.data?.errors ?? {}).flatMap(([key, values]) => values.map(value => `${key}: ${value}`)).join("; ");
    return new Error(details || error.response?.data?.message || (error.response ? `Grading API returned status ${error.response.status}.` : "Unable to connect to the API. Check grading-service and the proxy."));
  }
  return error instanceof Error ? error : new Error("Unable to load review data.");
}
async function managedRows(): Promise<ManagedAssignment[]> {
  const first = await http.get<ManagedPage>(`${BASE}/management/assignments`, { ...config(), timeout: 15000, params: { page: 0, size: 100 } });
  const rows = [...first.data.content];
  for (let page = 1; page < first.data.totalPages; page += 1) {
    const next = await http.get<ManagedPage>(`${BASE}/management/assignments`, { ...config(), timeout: 15000, params: { page, size: 100 } });
    rows.push(...next.data.content);
  }
  return rows.filter(row => ["SELF", "PEER", "INSTRUCTOR"].includes(row.type));
}
type ReviewPerson = { name: string; email: string };
async function reviewPeople(rows: ManagedAssignment[]): Promise<Map<string, ReviewPerson>> {
  const people = new Map<string, ReviewPerson>();
  await Promise.all([...new Set(rows.map(row => row.assessmentId))].map(async assessmentId => {
    try {
      const query = { q: "", linkId: "", status: "" as const, sort: "RECENT" as const, needsGrading: false, page: 0, size: 100 };
      const first = await candidateHubApi.people(assessmentId, query);
      const candidates = [...first.items];
      for (let page = 1; page < Math.ceil(first.total / Math.max(1, first.size)); page++) {
        candidates.push(...(await candidateHubApi.people(assessmentId, { ...query, page })).items);
      }
      for (const { member } of candidates) {
        const person = { name: member.fullName, email: member.email };
        people.set(`${assessmentId}:${member.id}`, person);
        for (const row of rows.filter(item => item.assessmentId === assessmentId && member.finishedAttemptId && item.submissionId === member.finishedAttemptId)) {
          people.set(`${assessmentId}:${row.ownerId}`, person);
        }
      }
    } catch { /* Keep review data available when candidate identities cannot be read. */ }
  }));
  return people;
}
function assignment(row: ManagedAssignment, people: Map<string, ReviewPerson>): ReviewAllocationPreview {
  const learner = (id: string) => ({ id, ...(people.get(`${row.assessmentId}:${id}`) ?? { name: "Name unavailable", email: "" }), hasSubmission: true });
  return {
    assignmentId: row.assignmentId, assessmentId: row.assessmentId, type: row.type, roundNumber: row.roundNumber ?? 1,
    anonymous: row.anonymous,
    reviewer: row.type === "INSTRUCTOR" ? { ...learner(row.reviewerId), name: people.get(`${row.assessmentId}:${row.reviewerId}`)?.name ?? "Instructor" } : learner(row.reviewerId),
    author: learner(row.ownerId),
    candidateGroupId: row.candidateGroupId, sessionName: row.sessionName, configurationVersion: row.configurationVersion, managementVersion: row.managementVersion,
    rubricId: row.rubricId, rubricName: "Assessment rubric", versionNumber: row.versionNumber,
    opensAt: row.opensAt, dueAt: row.dueAt, answerCount: row.progress.totalAnswers, reviewedAnswers: row.progress.reviewedAnswers,
    status: row.progress.status === "OVERDUE" ? "OVERDUE" : row.progress.status as ReviewAllocationPreview["status"],
  };
}
function listOptions(catalog: AssessmentDTO[], rows: ManagedAssignment[], people = new Map<string, ReviewPerson>()): ReviewAssignmentOptions {
  const assessments = new Map<string, ReviewAssessmentPreview>();
  const rubrics = new Map<string, ReviewRubricPreview>();
  const assignments: ReviewAssignmentOptions["assignments"] = {};
  for (const row of rows) {
    (assignments[row.assessmentId] ??= []).push(assignment(row, people));
    const rubric = rubrics.get(row.rubricId) ?? { id: row.rubricId, name: "Assessment rubric", versions: [] };
    if (!rubric.versions.some(version => version.number === row.versionNumber)) rubric.versions.push({ number: row.versionNumber,
      criteria: row.criteria.map(item => ({ id: item.criterionId, name: item.name, description: item.description ?? "", maxScore: item.maxScore, levels: mapLevelsFromApi(item.levels) })) });
    rubrics.set(row.rubricId, rubric);
  }
  for (const item of catalog) assessments.set(item.id, {
    id: item.id, title: item.title, learners: [], rubricId: null, rubricVersionNumber: null,
  });
  for (const row of rows) if (!assessments.has(row.assessmentId)) assessments.set(row.assessmentId, {
    id: row.assessmentId, title: row.assessmentTitle, learners: [], rubricId: null, rubricVersionNumber: null,
  });
  return { assessments: [...assessments.values()], rubrics: [...rubrics.values()], assignments };
}
async function options(catalog: AssessmentDTO[], rows: ManagedAssignment[]): Promise<ReviewAssignmentOptions> {
  const summary = listOptions(catalog, rows);
  const assessments = new Map(summary.assessments.map(item => [item.id, item]));
  const rubrics = new Map(summary.rubrics.map(item => [item.id, item]));
  const assignments = summary.assignments;
  // Reuse reads only within this load; never cache a mutable "latest" version across requests.
  const versions = new Map<string, Promise<RubricVersionPage>>();
  for (const item of catalog) {
    const assessment: ReviewAssessmentPreview = { id: item.id, title: item.title, learners: [], rubricId: null, rubricVersionNumber: null };
    assessments.set(item.id, assessment);
    try {
      // Only the selected assessment detail is supplied by configuration.loadAssessment.
      const detail = item;
      const demo = getDemoReviewRubricBinding(item.id);
      if (demo) {
        assessment.rubricBindingDemo = true;
        const existing = rows.filter(row => row.assessmentId === item.id && row.progress.status !== "CANCELLED");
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
          || (detail.departmentId != null && version.departmentId !== detail.departmentId)) {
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
            description: criterion.description ?? "", maxScore: criterion.maxScore, levels: mapLevelsFromApi(criterion.levels) })),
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
      const existing = rows.filter(row => row.assessmentId === item.id && row.progress.status !== "CANCELLED");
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
        || (detail.departmentId != null && version.departmentId !== detail.departmentId)) {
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
          description: criterion.description ?? "", maxScore: criterion.maxScore, levels: mapLevelsFromApi(criterion.levels) })),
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

/** Preview every pinned question, even when different rubrics cannot yet be allocated in one batch. */
async function questionRubrics(detail: AssessmentDTO, loaded: ReviewAssignmentOptions) {
  const assessment = loaded.assessments.find(item => item.id === detail.id);
  const questions = (detail.banks ?? []).flatMap(bank => bank.questions ?? [])
    .filter(question => question.type === "ESSAY" || question.type === "CODING");
  const requests = new Map<string, Promise<{ rubric: ReviewRubricPreview; versionNumber: number }>>();
  return Promise.all(questions.map(async (question, index) => {
    const base = { questionId: question.id, questionOrder: index + 1, questionContent: question.content };
    const rubricId = question.rubricId || (assessment?.rubricBindingDemo ? assessment.rubricId : null);
    if (!rubricId) return { ...base, error: "This question has no linked rubric." };
    const boundVersion = rubricId === assessment?.rubricId ? assessment.rubricVersionNumber : null;
    const existing = loaded.rubrics.find(rubric => rubric.id === rubricId);
    if (boundVersion && existing?.versions.some(version => version.number === boundVersion))
      return { ...base, rubric: existing, versionNumber: boundVersion };
    const key = `${rubricId}:${boundVersion ?? "unbound"}`;
    let request = requests.get(key);
    if (!request) {
      request = (async () => {
        const version = boundVersion
          ? (await http.get<RubricVersionResponse>(`/v1/rubric/${encodeURIComponent(rubricId)}/versions/${boundVersion}`)).data
          : await (async () => {
            const history = (await http.get<RubricVersionPage>(`/v1/rubric/${encodeURIComponent(rubricId)}/versions`,
              { params: { page: 0, size: 2, sort: "versionNumber,desc" } })).data;
            if (history.totalElements !== 1 || history.content.length !== 1)
              throw new Error("The question rubric needs an explicit version; no latest version is chosen automatically.");
            return history.content[0];
          })();
        if (version.rubricId !== rubricId || (boundVersion != null && version.versionNumber !== boundVersion)
          || !Number.isInteger(version.versionNumber) || version.versionNumber < 1
          || (detail.departmentId != null && version.departmentId !== detail.departmentId)
          || !version.criteria?.length || version.criteria.some(item => !item.criterionId || !Number.isFinite(item.maxScore)))
          throw new Error("The question rubric version is invalid or belongs to another tenant.");
        return { versionNumber: version.versionNumber, rubric: { id: rubricId, name: version.title,
          versions: [{ number: version.versionNumber, criteria: version.criteria.map(item => ({ id: item.criterionId,
            name: item.name, description: item.description ?? "", maxScore: item.maxScore, levels: mapLevelsFromApi(item.levels) })) }] } };
      })();
      requests.set(key, request);
    }
    try { return { ...base, ...await request }; }
    catch (error) { return { ...base, error: message(error).message }; }
  }));
}

/** HTTP only. No demo fallback, user IDs/tenant headers or implicit retries of writes. */
export function createReviewAssignmentHttpGateway(): ReviewAssignmentPreviewGateway {
  let latestRows: ManagedAssignment[] = [];
  async function reloadRows() { latestRows = await managedRows(); return latestRows; }
  async function readAfterWrite(assessmentId: string, type?: "SELF" | "PEER" | "INSTRUCTOR") {
    try {
      const rows = await reloadRows();
      const people = await reviewPeople(rows);
      return rows.filter(row => row.assessmentId === assessmentId && (!type || row.type === type)).map(row => assignment(row, people));
    }
    catch { throw new Error("The backend accepted the operation, but results could not be reloaded. Refresh the data before continuing."); }
  }
  return {
    load: async () => {
      try { const rows = await reloadRows(); return listOptions([], rows, await reviewPeople(rows)); }
      catch (error) { throw message(error); }
    },
    configuration: {
      loadCatalog: async () => {
        try { return listOptions(await assessmentApi.getAllForFilters({ hasSubmittedAttempts: true }), []); }
        catch (error) { throw message(error); }
      },
      loadAssessment: async id => {
        try {
          const detail = await assessmentApi.getById(id);
          if (detail.id !== id) throw new Error("Assessment response does not match the selected assessment.");
          const loaded = await options([detail], latestRows.filter(row => row.assessmentId === id));
          const selected = loaded.assessments.find(item => item.id === id);
          if (selected) selected.questionRubrics = await questionRubrics(detail, loaded);
          return loaded;
        } catch (error) { throw message(error); }
      },
    },
    allocate: async input => {
      try {
        const response = await http.post<AllocationResponse>(`${BASE}/assignments`, {
          assessmentId: input.assessmentId, ...(input.candidateGroupId ? { candidateGroupId: input.candidateGroupId } : {}), rubricId: input.rubricId, versionNumber: input.versionNumber,
          anonymous: input.type === "PEER" && !!input.anonymous, dueAt: input.dueAt, ...(input.opensAt ? { opensAt: input.opensAt } : {}),
        }, { ...config(), params: { type: input.type ?? "PEER" } });
        const assignments = await readAfterWrite(input.assessmentId);
        return { ...response.data, assessmentId: input.assessmentId, type: input.type ?? "PEER", assignments,
          excludedLearners: [], excludedLearnersKnown: false };
      } catch (error) { throw message(error); }
    },
    updateDeadline: async input => {
      try {
        await http.patch(`${BASE}/assessments/${encodeURIComponent(input.assessmentId)}/assignments`, {
          expectedVersion: input.expectedVersion, dueAt: input.dueAt, ...(input.opensAt !== undefined ? { opensAt: input.opensAt } : {}), ...(input.candidateGroupId ? { candidateGroupId: input.candidateGroupId } : {}),
        }, { ...config(), params: { type: input.type } });
        return await readAfterWrite(input.assessmentId, input.type);
      } catch (error) { throw message(error); }
    },
    cancel: async (assessmentId, type, expectedVersion, candidateGroupId) => {
      try {
        await http.delete(`${BASE}/assessments/${encodeURIComponent(assessmentId)}/assignments`, {
          ...config(), params: { type, expectedVersion, ...(candidateGroupId ? { candidateGroupId } : {}) },
        });
        return await readAfterWrite(assessmentId, type);
      } catch (error) { throw message(error); }
    },
  };
}

export type CandidateReviewAssignment = Pick<ManagedAssignment,
  "assignmentId" | "assessmentId" | "candidateGroupId" | "submissionId" | "type" | "roundNumber" | "progress">;

/** Read existing allocations only; opening a candidate never creates a review. */
export async function loadCandidateReviewAssignments(assessmentId: string): Promise<CandidateReviewAssignment[]> {
  try { return (await managedRows()).filter(row => row.assessmentId === assessmentId); }
  catch (error) { throw message(error); }
}

export function findCandidateReviewAssignment(rows: CandidateReviewAssignment[], groupId: string, attemptId: string) {
  return rows.filter(row => row.candidateGroupId === groupId && row.submissionId === attemptId
    && row.progress.status !== "CANCELLED")
    .sort((a, b) => (b.roundNumber ?? 1) - (a.roundNumber ?? 1))[0];
}

export async function resolveInstructorGradingAssignment(assessmentId: string, attemptId: string, groupId: string): Promise<string> {
  const existing = findCandidateReviewAssignment(await loadCandidateReviewAssignments(assessmentId), groupId, attemptId);
  if (!existing) throw new Error("Create a review for this session before opening this submission.");
  return existing.assignmentId;
}
