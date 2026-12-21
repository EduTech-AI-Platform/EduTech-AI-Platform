import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AssessmentDTO } from "../types/assessment";
import { AxiosError } from "axios";
import { createReviewAssignmentHttpGateway } from "./peer_review_http.api";
import { candidateHubApi } from "./candidateHub.api";
import http from "@/shared/api/axios";
import { assessmentApi } from "./assessment.api";

vi.mock("@/shared/api/axios", () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock("./candidateHub.api", () => ({ candidateHubApi: { people: vi.fn() } }));
vi.mock("./assessment.api", () => ({ assessmentApi: { getAllForFilters: vi.fn(), getById: vi.fn() } }));
const row = (id = "assigned-1", overrides = {}) => ({
  assignmentId: id, assessmentId: "assessment-1", assessmentTitle: "Java API", reviewerId: "reviewer-1", ownerId: "owner-1",
  type: "PEER", anonymous: true, rubricId: "rubric-1", versionNumber: 2, dueAt: null,
  managementVersion: 0, configurationVersion: 0,
  progress: { status: "ASSIGNED", totalAnswers: 3, reviewedAnswers: 0 },
  criteria: [{ criterionId: "criterion-1", name: "Logic", description: "Logic đúng", maxScore: 10 }], ...overrides,
});
const managedPage = (rows = [row()]) => ({ data: { content: rows, page: 0, totalPages: 1 } });
function catalog(): AssessmentDTO[] {
  return [{ id: "assessment-1", title: "Java API", type: "ESSAY", status: "PUBLISHED", durationMinutes: 60, questionCount: 1, isActive: true,
    banks: [{ bankId: "bank-1", bankName: "Java", questionCount: 1, easyCount: 1, mediumCount: 0, hardCount: 0,
      questions: [{ id: "question-1", revisionNumber: 1, type: "ESSAY", difficulty: "EASY", content: "OOP?", points: 10, rubricId: "rubric-1" }] }] }];
}
function rubricVersion(overrides = {}) {
  return { rubricId: "rubric-1", versionNumber: 7, title: "Rubric Java", departmentId: 122,
    criteria: [{ criterionId: "criterion-7", name: "Logic", description: "Logic đúng", maxScore: 10 }], ...overrides };
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(candidateHubApi.people).mockResolvedValue({ items: [], page: 0, size: 100, total: 0, statusCounts: {}, gradesAvailable: false });
  vi.unstubAllEnvs();
  vi.mocked(assessmentApi.getAllForFilters).mockResolvedValue(catalog());
  vi.mocked(assessmentApi.getById).mockResolvedValue(catalog()[0]);
  vi.mocked(http.get).mockResolvedValue(managedPage());
});
async function loadConfigured() {
  const gateway = createReviewAssignmentHttpGateway();
  await gateway.load();
  const catalog = await gateway.configuration!.loadCatalog();
  return gateway.configuration!.loadAssessment(catalog.assessments[0].id);
}
describe("Review manager HTTP adapter", () => {
  it("does not bind a review rubric for a multiple-choice-only quiz", async () => {
    const detail = catalog()[0];
    detail.type = "QUIZ";
    detail.banks[0].questions = [{ ...detail.banks[0].questions[0], type: "MULTIPLE_CHOICE", rubricId: "" }];
    vi.mocked(assessmentApi.getById).mockResolvedValue(detail);
    const loaded = await createReviewAssignmentHttpGateway().configuration!.loadAssessment(detail.id);
    expect(loaded.assessments[0]).toMatchObject({ rubricId: null, rubricVersionNumber: null, questionRubrics: [] });
    expect(loaded.assessments[0].rubricBindingMessage).toContain("No essay or coding questions");
    expect(http.get).not.toHaveBeenCalled();
  });
  it.each(["ESSAY", "CODING"] as const)("reviews only %s questions in a quiz containing multiple-choice questions", async type => {
    const detail = catalog()[0];
    detail.type = "QUIZ";
    detail.banks[0].questions[0].type = type;
    detail.banks[0].questions.push({ ...detail.banks[0].questions[0], id: "quiz-question", type: "MULTIPLE_CHOICE", rubricId: "", content: "Choose one answer" });
    vi.mocked(assessmentApi.getById).mockResolvedValue(detail);
    vi.mocked(http.get).mockResolvedValue({ data: { content: [rubricVersion({ versionNumber: 1 })], totalElements: 1 } });
    const loaded = await createReviewAssignmentHttpGateway().configuration!.loadAssessment(detail.id);
    expect(loaded.assessments[0]).toMatchObject({ rubricId: "rubric-1", rubricVersionNumber: 1 });
    expect(loaded.assessments[0].questionRubrics?.map(question => question.questionId)).toEqual(["question-1"]);
    expect(http.get).toHaveBeenCalledTimes(1);
  });
  it("keeps a question preview for every selected question even when they share a rubric", async () => {
    const detail = catalog()[0];
    detail.banks[0].questions.push({ ...detail.banks[0].questions[0], id: "question-2", content: "Composition?" });
    vi.mocked(assessmentApi.getById).mockResolvedValue(detail);
    vi.mocked(http.get).mockResolvedValue({ data: { content: [rubricVersion({ versionNumber: 1 })], totalElements: 1 } });
    const loaded = await createReviewAssignmentHttpGateway().configuration!.loadAssessment("assessment-1");
    expect(loaded.assessments[0].questionRubrics?.map(question => question.questionContent)).toEqual(["OOP?", "Composition?"]);
    expect(loaded.assessments[0].questionRubrics?.every(question => question.rubric?.id === "rubric-1" && question.versionNumber === 1)).toBe(true);
    expect(http.get).toHaveBeenCalledTimes(1);
  });
  it("previews distinct question rubrics without claiming the single-rubric allocation API can create them", async () => {
    const detail = catalog()[0];
    detail.banks[0].questions.push({ ...detail.banks[0].questions[0], id: "question-2", rubricId: "rubric-2", content: "Composition?" });
    vi.mocked(assessmentApi.getById).mockResolvedValue(detail);
    vi.mocked(http.get).mockImplementation(async url => ({ data: { content: [rubricVersion({ rubricId: String(url).includes("rubric-2") ? "rubric-2" : "rubric-1", versionNumber: 1 })], totalElements: 1 } }));
    const loaded = await createReviewAssignmentHttpGateway().configuration!.loadAssessment("assessment-1");
    expect(loaded.assessments[0].rubricId).toBeNull();
    expect(loaded.assessments[0].questionRubrics?.map(question => question.rubric?.id)).toEqual(["rubric-1", "rubric-2"]);
  });
  it("requests only assessments with finalized submitted attempts for the creation picker", async () => {
    await createReviewAssignmentHttpGateway().configuration!.loadCatalog();
    expect(assessmentApi.getAllForFilters).toHaveBeenCalledWith({ hasSubmittedAttempts: true });
  });
  it("shows assigned reviews without waiting for the assessment catalog or any details", async () => {
    vi.mocked(assessmentApi.getAllForFilters).mockReturnValue(new Promise(() => {}));
    const data = await createReviewAssignmentHttpGateway().load();
    expect(data.assignments["assessment-1"]).toHaveLength(1);
    expect(data.assessments[0]).toMatchObject({ id: "assessment-1", title: "Java API", rubricId: null });
    expect(assessmentApi.getAllForFilters).not.toHaveBeenCalled();
    expect(assessmentApi.getById).not.toHaveBeenCalled();
    expect(http.get).toHaveBeenCalledExactlyOnceWith("/api/v1/answer-reviews/management/assignments", expect.objectContaining({ timeout: 15000 }));
  });
  it("loads the catalog on demand and fetches only the selected assessment detail", async () => {
    vi.mocked(assessmentApi.getAllForFilters).mockResolvedValue(Array.from({ length: 36 }, (_, index) => ({ ...catalog()[0], id: `assessment-${index+1}` })));
    const gateway = createReviewAssignmentHttpGateway();
    await gateway.load();
    const choices = await gateway.configuration!.loadCatalog();
    expect(choices.assessments).toHaveLength(36);
    expect(assessmentApi.getById).not.toHaveBeenCalled();
    await gateway.configuration!.loadAssessment("assessment-1");
    expect(assessmentApi.getById).toHaveBeenCalledExactlyOnceWith("assessment-1");
  });
  it("rejects configuration returned for a different assessment", async () => {
    const gateway = createReviewAssignmentHttpGateway();
    await gateway.load();
    vi.mocked(assessmentApi.getById).mockResolvedValue({ ...catalog()[0], id: "other-assessment" });
    await expect(gateway.configuration!.loadAssessment("assessment-1")).rejects.toThrow("does not match the selected assessment");
  });
  it("keeps IDs for API operations while replacing reviewer and rubric ID labels", async () => {
    const alice = "e0121220-0000-4000-8000-000000000211";
    const bob = "e0121220-0000-4000-8000-000000000212";
    const rubric = "e0121220-0000-4000-8000-000000000010";
    vi.mocked(http.get).mockResolvedValue(managedPage([
      row("one", { reviewerId: alice, ownerId: bob, rubricId: rubric }),
      row("two", { reviewerId: bob, ownerId: alice, rubricId: rubric }),
    ]));
    const data = await createReviewAssignmentHttpGateway().load();
    const assignments = data.assignments["assessment-1"];
    expect(assignments[0].reviewer).toMatchObject({ id: alice, name: "Name unavailable" });
    expect(assignments[0].author.name).toBe(assignments[1].reviewer.name);
    expect(assignments[0].rubricId).toBe(rubric);
    expect(assignments[0].rubricName).toBe("Assessment rubric");
    expect(data.rubrics[0].name).not.toContain(rubric);
  });
  it("uses the explicit development demo binding without requiring upstream selected questions", async () => {
    vi.stubEnv("DEV", true);
    const detail = { ...catalog()[0], id: "f32237a2-6949-421e-adcb-563f7fe9a6d2", departmentId: 122, banks: [] };
    vi.mocked(assessmentApi.getAllForFilters).mockResolvedValue([detail]);
    vi.mocked(assessmentApi.getById).mockResolvedValue(detail);
    vi.mocked(http.get).mockResolvedValueOnce(managedPage([])).mockResolvedValueOnce({ data: rubricVersion({ rubricId: "08136fee-b6c9-4101-bf8f-3d8beae44cbe", versionNumber: 1 }) });
    const data = await loadConfigured();
    expect(data.assessments[0]).toMatchObject({ rubricBindingDemo: true, rubricId: "08136fee-b6c9-4101-bf8f-3d8beae44cbe", rubricVersionNumber: 1 });
    expect(http.get).toHaveBeenLastCalledWith("/v1/rubric/08136fee-b6c9-4101-bf8f-3d8beae44cbe/versions/1");
    expect(data.rubrics[0].versions[0].criteria[0].id).toBe("criterion-7");
  });
  it("never enables demo binding in production builds", async () => {
    vi.stubEnv("DEV", false);
    const detail = { ...catalog()[0], id: "f32237a2-6949-421e-adcb-563f7fe9a6d2", banks: [] };
    vi.mocked(assessmentApi.getAllForFilters).mockResolvedValue([detail]);
    vi.mocked(assessmentApi.getById).mockResolvedValue(detail);
    vi.mocked(http.get).mockResolvedValue(managedPage([]));
    const data = await loadConfigured();
    expect(data.assessments[0].rubricBindingDemo).toBeUndefined();
    expect(data.assessments[0].rubricId).toBeNull();
    expect(http.get).toHaveBeenCalledTimes(1);
  });
  it("does not override existing snapshot with the demo binding", async () => {
    vi.stubEnv("DEV", true);
    const detail = { ...catalog()[0], id: "f32237a2-6949-421e-adcb-563f7fe9a6d2", banks: [] };
    vi.mocked(assessmentApi.getAllForFilters).mockResolvedValue([detail]);
    vi.mocked(assessmentApi.getById).mockResolvedValue(detail);
    vi.mocked(http.get).mockResolvedValue(managedPage([row("old", { assessmentId: detail.id })]));
    const data = await loadConfigured();
    expect(data.assessments[0].rubricId).toBeNull();
    expect(data.assessments[0].rubricBindingMessage).toContain("snapshots are not overwritten");
    expect(data.assignments[detail.id][0].rubricId).toBe("rubric-1");
  });
  it("still rejects demo rubric from a different tenant", async () => {
    vi.stubEnv("DEV", true);
    const detail = { ...catalog()[0], id: "f32237a2-6949-421e-adcb-563f7fe9a6d2", departmentId: 123, banks: [] };
    vi.mocked(assessmentApi.getAllForFilters).mockResolvedValue([detail]);
    vi.mocked(assessmentApi.getById).mockResolvedValue(detail);
    vi.mocked(http.get).mockResolvedValueOnce(managedPage([])).mockResolvedValueOnce({ data: rubricVersion({ rubricId: "08136fee-b6c9-4101-bf8f-3d8beae44cbe", versionNumber: 1 }) });
    const data = await loadConfigured();
    expect(data.assessments[0].rubricId).toBeNull();
    expect(data.assessments[0].rubricBindingMessage).toContain("same tenant");
  });
  it("loads all manager pages and maps immutable rubric/progress with student labels and immutable rubric/progress", async () => {
    vi.mocked(http.get).mockResolvedValueOnce({ data: { content: [row()], page: 0, totalPages: 2 } }).mockResolvedValueOnce(managedPage([row("assigned-2", { progress: { status: "OVERDUE", totalAnswers: 3, reviewedAnswers: 1 } })]));
    const data = await loadConfigured();
    expect(http.get).toHaveBeenNthCalledWith(2, "/api/v1/answer-reviews/management/assignments", expect.objectContaining({ params: { page: 1, size: 100 } }));
    expect(data.assignments["assessment-1"]).toHaveLength(2);
    expect(data.assignments["assessment-1"][0].reviewer.name).toBe("Name unavailable");
    expect(data.assignments["assessment-1"][1].status).toBe("OVERDUE");
    expect(data.rubrics[0].versions[0].criteria[0].maxScore).toBe(10);
    expect(data.assessments[0].rubricVersionNumber).toBe(2);
  });
  it("loads a new rubric binding after cancellation without rewriting historical snapshots", async () => {
    vi.mocked(http.get).mockResolvedValueOnce(managedPage([row("old", { roundNumber: 1,
      progress: { status: "CANCELLED", totalAnswers: 3, reviewedAnswers: 2 } })]))
      .mockResolvedValueOnce({ data: { content: [rubricVersion()], totalElements: 1 } });
    const data = await loadConfigured();
    expect(data.assessments[0].rubricVersionNumber).toBe(7);
    expect(data.assignments["assessment-1"][0]).toMatchObject({ roundNumber: 1, versionNumber: 2, status: "CANCELLED", reviewedAnswers: 2 });
    expect(data.rubrics[0].versions.map(version => version.number)).toEqual([2, 7]);
  });

  it("loads selected questions and the single actual rubric version for a first assignment", async () => {
    const list = catalog(); list[0].banks[0].questions = [];
    vi.mocked(assessmentApi.getAllForFilters).mockResolvedValue(list);
    vi.mocked(http.get).mockResolvedValueOnce(managedPage([])).mockResolvedValueOnce({ data: { totalElements: 1, content: [rubricVersion()] } });
    const data = await loadConfigured();
    expect(assessmentApi.getById).toHaveBeenCalledWith("assessment-1");
    expect(http.get).toHaveBeenLastCalledWith("/v1/rubric/rubric-1/versions", { params: { page: 0, size: 2, sort: "versionNumber,desc" } });
    expect(data.assessments[0]).toMatchObject({ rubricId: "rubric-1", rubricVersionNumber: 7 });
    expect(data.rubrics[0]).toMatchObject({ name: "Rubric Java", versions: [{ number: 7, criteria: [{ id: "criterion-7", name: "Logic", maxScore: 10 }] }] });
  });
  it("does not choose latest when multiple rubric versions exist", async () => {
    vi.mocked(http.get).mockResolvedValueOnce(managedPage([])).mockResolvedValueOnce({ data: { totalElements: 2, content: [rubricVersion(), rubricVersion({ versionNumber: 6 })] } });
    const data = await loadConfigured();
    expect(data.assessments[0].rubricVersionNumber).toBeNull();
    expect(data.assessments[0].rubricBindingMessage).toContain("latest version is not selected automatically");
  });
  it("reports missing question rubric separately without loading any version", async () => {
    const detail = catalog()[0]; detail.banks[0].questions[0].rubricId = "";
    vi.mocked(assessmentApi.getById).mockResolvedValue(detail);
    vi.mocked(http.get).mockResolvedValue(managedPage([]));
    const data = await loadConfigured();
    expect(data.assessments[0].rubricBindingMessage).toContain("no linked rubric");
    expect(http.get).toHaveBeenCalledTimes(1);
  });
  it("keeps existing management visible when detail loading is denied", async () => {
    vi.mocked(assessmentApi.getById).mockRejectedValue(new Error("Forbidden"));
    const gateway = createReviewAssignmentHttpGateway();
    const data = await gateway.load();
    expect(data.assignments["assessment-1"]).toHaveLength(1);
    await expect(gateway.configuration!.loadAssessment("assessment-1")).rejects.toThrow("Forbidden");
  });
  it("does not substitute a rubric snapshot after a rubric API failure", async () => {
    vi.mocked(http.get).mockResolvedValueOnce(managedPage([])).mockRejectedValueOnce(new Error("Rubric unavailable"));
    const data = await loadConfigured();
    expect(data.assessments[0].rubricBindingMessage).toContain("Rubric unavailable");
    expect(data.assessments[0].rubricId).toBeNull();
  });
  it("rejects a rubric version from a different assessment tenant", async () => {
    vi.mocked(assessmentApi.getById).mockResolvedValue({ ...catalog()[0], departmentId: 122 });
    vi.mocked(http.get).mockResolvedValueOnce(managedPage([])).mockResolvedValueOnce({ data: { totalElements: 1, content: [rubricVersion({ departmentId: 123 })] } });
    const data = await loadConfigured();
    expect(data.assessments[0].rubricBindingMessage).toContain("tenant");
    expect(data.assessments[0].rubricId).toBeNull();
  });
  it("blocks a binding that conflicts with the assessment question rubric", async () => {
    const data = catalog(); data[0].banks[0].questions[0].rubricId = "other-rubric";
    vi.mocked(assessmentApi.getAllForFilters).mockResolvedValue(data);
    vi.mocked(assessmentApi.getById).mockResolvedValue(data[0]);
    expect((await loadConfigured()).assessments[0].rubricId).toBeNull();
  });
  it("sends the common deadline with configuration version and reloads both assignments", async () => {
    vi.mocked(http.patch).mockResolvedValue({ data: { managementVersion: 1 } });
    vi.mocked(http.get).mockResolvedValue(managedPage([row("assigned-1", { configurationVersion: 1 }), row("assigned-2", { configurationVersion: 1 })]));
    const updated = await createReviewAssignmentHttpGateway().updateDeadline({ assessmentId: "assessment-1", type: "PEER", expectedVersion: 0, opensAt: "2030-12-01T10:00:00Z", dueAt: null });
    expect(http.patch).toHaveBeenCalledExactlyOnceWith("/api/v1/answer-reviews/assessments/assessment-1/assignments", { expectedVersion: 0, opensAt: "2030-12-01T10:00:00Z", dueAt: null }, { baseURL: "/grading-api", params: { type: "PEER" } });
    expect(updated).toHaveLength(2);
    expect(updated.every(item => item.configurationVersion === 1)).toBe(true);
  });
  it("cancels the selected type with expectedVersion and reads history after HTTP 204", async () => {
    vi.mocked(http.delete).mockResolvedValue({ status: 204 });
    vi.mocked(http.get).mockResolvedValue(managedPage([row("assigned-1", { progress: { status: "CANCELLED", totalAnswers: 3, reviewedAnswers: 3 }, configurationVersion: 1 })]));
    const updated = await createReviewAssignmentHttpGateway().cancel("assessment-1", "PEER", 0);
    expect(http.delete).toHaveBeenCalledExactlyOnceWith("/api/v1/answer-reviews/assessments/assessment-1/assignments", { baseURL: "/grading-api", params: { type: "PEER", expectedVersion: 0 } });
    expect(updated[0]).toMatchObject({ status: "CANCELLED", reviewedAnswers: 3 });
  });
  it("sends the selected opening and end dates to the allocation API", async () => {
    vi.mocked(http.post).mockResolvedValue({ data: { createdCount: 2, reusedCount: 0 } });
    await createReviewAssignmentHttpGateway().allocate({ assessmentId: "assessment-1", type: "PEER", rubricId: "rubric-1", versionNumber: 2,
      opensAt: "2099-01-01T00:00:00Z", dueAt: "2099-01-02T00:00:00Z" });
    expect(http.post).toHaveBeenCalledWith("/api/v1/answer-reviews/assignments", expect.objectContaining({
      opensAt: "2099-01-01T00:00:00Z", dueAt: "2099-01-02T00:00:00Z",
    }), expect.anything());
  });
  it("creates through POST and reloads manager rows without fabricating excluded learners", async () => {
    vi.mocked(http.post).mockResolvedValue({ data: { createdCount: 2, reusedCount: 0 } });
    const result = await createReviewAssignmentHttpGateway().allocate({ assessmentId: "assessment-1", type: "SELF", rubricId: "rubric-1", versionNumber: 2, dueAt: null, anonymous: true });
    expect(http.post).toHaveBeenCalledExactlyOnceWith("/api/v1/answer-reviews/assignments", { assessmentId: "assessment-1", rubricId: "rubric-1", versionNumber: 2, dueAt: null, anonymous: false }, { baseURL: "/grading-api", params: { type: "SELF" } });
    expect(result.excludedLearnersKnown).toBe(false);
  });
  it("surfaces server errors and never substitutes demo data or retries writes", async () => {
    const error = new AxiosError("request failed");
    error.response = { status: 409, data: { message: "Configuration changed" } } as typeof error.response;
    vi.mocked(http.patch).mockRejectedValue(error);
    await expect(createReviewAssignmentHttpGateway().updateDeadline({ assessmentId: "assessment-1", type: "PEER", expectedVersion: 0, dueAt: null })).rejects.toThrow("Configuration changed");
    expect(http.patch).toHaveBeenCalledTimes(1);
    expect(http.get).not.toHaveBeenCalled();
    vi.mocked(http.get).mockRejectedValue(new Error("API unavailable"));
    await expect(createReviewAssignmentHttpGateway().load()).rejects.toThrow("API unavailable");
  });
  it("explains an existing assignment conflict without exposing the technical snapshot error", async () => {
    const error = new AxiosError("request failed");
    error.response = { status: 409, data: { message: "Existing submission assignment differs from this plan, rubric, or submitted content; history cannot be replaced" } } as typeof error.response;
    vi.mocked(http.post).mockRejectedValue(error);
    await expect(createReviewAssignmentHttpGateway().allocate({ assessmentId: "assessment-1", type: "PEER", rubricId: "rubric-1", versionNumber: 2, dueAt: null }))
      .rejects.toThrow("A review request already exists with different settings or submitted work. Open Manage reviews to view it or update its schedule. Existing reviews have been kept.");
    expect(http.post).toHaveBeenCalledTimes(1);
    expect(http.get).not.toHaveBeenCalled();
  });
  it("tells the user when a committed write cannot be refreshed", async () => {
    vi.mocked(http.patch).mockResolvedValue({ data: {} });
    vi.mocked(http.get).mockRejectedValue(new Error("offline"));
    await expect(createReviewAssignmentHttpGateway().updateDeadline({ assessmentId: "assessment-1", type: "PEER", expectedVersion: 0, dueAt: null })).rejects.toThrow("The backend accepted the operation");
    expect(http.patch).toHaveBeenCalledTimes(1);
  });
});

it("retains saved opening and end dates from the management response", async () => {
  const opensAt = "2026-11-02T13:20:00Z";
  const dueAt = "2026-11-09T16:59:00Z";
  vi.mocked(http.get).mockResolvedValue(managedPage([row("assigned-1", { opensAt, dueAt })]));
  const options = await createReviewAssignmentHttpGateway().load();
  expect(options.assignments["assessment-1"][0]).toMatchObject({ opensAt, dueAt });
});

it("uses candidate names and emails for reviewer and author across roster pages", async () => {
  vi.mocked(http.get).mockResolvedValue(managedPage([
    row("one", { reviewerId: "auth-alice", ownerId: "auth-bob", submissionId: "bob-attempt" }),
    row("two", { reviewerId: "auth-bob", ownerId: "auth-alice", submissionId: "alice-attempt" }),
  ]));
  const person = (id: string, fullName: string, email: string, finishedAttemptId: string) => ({ linkId: "session", linkName: "Morning", member: { id, fullName, email, finishedAttemptId, invitationStatus: "INVITED" as const, attemptsUsed: 1 } });
  vi.mocked(candidateHubApi.people)
    .mockResolvedValueOnce({ items: [person("alice-member", "Alice Nguyen", "alice@example.invalid", "alice-attempt")], page: 0, size: 1, total: 2, statusCounts: {}, gradesAvailable: false })
    .mockResolvedValueOnce({ items: [person("bob-member", "Bob Tran", "bob@example.invalid", "bob-attempt")], page: 1, size: 1, total: 2, statusCounts: {}, gradesAvailable: false });
  const options = await createReviewAssignmentHttpGateway().load();
  expect(options.assignments["assessment-1"][0].reviewer).toMatchObject({ name: "Alice Nguyen", email: "alice@example.invalid" });
  expect(options.assignments["assessment-1"][0].author).toMatchObject({ name: "Bob Tran", email: "bob@example.invalid" });
  expect(candidateHubApi.people).toHaveBeenLastCalledWith("assessment-1", expect.objectContaining({ page: 1 }));
});
it("does not invent names when candidate identities are unavailable", async () => {
  vi.mocked(candidateHubApi.people).mockRejectedValue(new Error("Forbidden"));
  const options = await createReviewAssignmentHttpGateway().load();
  expect(options.assignments["assessment-1"][0].reviewer).toMatchObject({ name: "Name unavailable", email: "" });
});

it("does not match identities through missing submission IDs", async () => {
  vi.mocked(http.get).mockResolvedValue(managedPage([row("one", { reviewerId: "unknown-reviewer", ownerId: "unknown-author" })]));
  vi.mocked(candidateHubApi.people).mockResolvedValue({
    items: [{ linkId: "session", linkName: "Morning", member: { id: "unrelated", fullName: "Unrelated candidate", email: "unrelated@example.invalid", invitationStatus: "INVITED", attemptsUsed: 0 } }],
    page: 0, size: 100, total: 1, statusCounts: {}, gradesAvailable: false,
  });
  const options = await createReviewAssignmentHttpGateway().load();
  expect(options.assignments["assessment-1"][0].author.name).toBe("Name unavailable");
  expect(options.assignments["assessment-1"][0].reviewer.name).toBe("Name unavailable");
});
